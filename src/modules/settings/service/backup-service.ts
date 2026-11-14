import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AppError } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { BackupRegistryRepository } from '../repository/backup-registry-repository';
import type { BackupManifest, BackupRegistryEntry, VerifyResult } from '../types/backup-types';
import type { ActorContext } from '../types/settings-types';
import { BuildAuditEvent } from './audit-events';
import { ReadSnapshotHeadHash } from './audit-anchor';
import { BuildContainer, CollectSchemaVersions, Sha256Hex } from './backup-container';
import { ChooseIterations, DeriveBackupKey, SealBackup } from './backup-crypto';
import {
  BuildBackupFileName,
  EnsureWritableDirectory,
  ReadMasterKeyFile,
  ResolveBackupDirectory,
  WriteFileAtomically,
} from './backup-files';
import { InspectBackup } from './backup-inspector';
import type { MaintenanceState } from './maintenance-state';
import type { SettingsService } from './settings-service';

const LIST_LIMIT = 200;

/** Encrypted local backup: create, list, verify (US-SET-003). */
export class BackupService {
  private busy = false;

  constructor(
    private readonly ctx: ModuleContext,
    private readonly registry: BackupRegistryRepository,
    private readonly settings: SettingsService,
    private readonly maintenance: MaintenanceState,
  ) {}

  GetBackupDirectory(): string {
    return ResolveBackupDirectory(
      String(this.settings.GetTyped('backup.directory') ?? ''),
      this.ctx.config.backupDir,
    );
  }

  get allowLowIterations(): boolean {
    return this.ctx.config.nodeEnv === 'test';
  }

  List(): BackupRegistryEntry[] {
    return this.registry.List(LIST_LIMIT);
  }

  /** SQLite online backup -> manifest -> gzip -> AES-256-GCM (key from the Admin passphrase) -> atomic file write. */
  async CreateBackup(passphrase: string, actor: ActorContext): Promise<BackupRegistryEntry> {
    if (this.busy || this.maintenance.isActive) {
      throw AppError.Conflict('OPERATION_IN_PROGRESS', 'Another backup or restore is already running.');
    }
    this.busy = true;
    const id = this.ctx.ids.NewId();
    const fileName = BuildBackupFileName('clinic-backup', this.ctx.clock.Now(), id);
    this.ctx.WithTransaction((db) =>
      this.registry.Insert(db, {
        id,
        kind: 'backup',
        fileName,
        status: 'started',
        appVersion: this.ctx.config.appVersion,
        createdBy: actor.userId,
        createdAt: this.ctx.clock.NowIso(),
      }),
    );
    const directory = this.GetBackupDirectory();
    const finalPath = join(directory, fileName);
    try {
      EnsureWritableDirectory(directory);
      const fileBytes = await this.BuildEncryptedBackup(passphrase);
      WriteFileAtomically(finalPath, fileBytes);
      const sha256 = Sha256Hex(fileBytes);
      this.ctx.WithTransaction((db) => {
        this.registry.Complete(db, id, { sizeBytes: fileBytes.length, sha256, status: 'completed' });
        this.ctx.ports.audit.Record(
          BuildAuditEvent(
            actor,
            'backup.create',
            'backup',
            id,
            `backup ${fileName} created (${fileBytes.length} bytes)`,
          ),
          db,
        );
      });
    } catch (error) {
      this.RecordFailure(id, actor, 'backup.create', error);
      throw error instanceof AppError
        ? error
        : new AppError(500, 'BACKUP_FAILED', 'The backup could not be created.');
    } finally {
      this.busy = false;
    }
    this.ctx.Publish('BackupCompleted', { backupId: id });
    return this.registry.FindById(id) as BackupRegistryEntry;
  }

  private async BuildEncryptedBackup(passphrase: string): Promise<Buffer> {
    const workDir = mkdtempSync(join(tmpdir(), 'cms-backup-'));
    try {
      const snapshotPath = join(workDir, 'snapshot.db');
      await this.ctx.db.backup(snapshotPath);
      const dbBytes = readFileSync(snapshotPath);
      const keyBytes = ReadMasterKeyFile(this.ctx.config.keysDir);
      const manifest: BackupManifest = {
        format: 'CMSBK1',
        createdAt: this.ctx.clock.NowIso(),
        appVersion: this.ctx.config.appVersion,
        schemaVersions: CollectSchemaVersions(this.ctx.db),
        dbSha256: Sha256Hex(dbBytes),
        dbBytes: dbBytes.length,
        auditHeadHash: ReadSnapshotHeadHash(snapshotPath),
        keyIncluded: keyBytes !== null,
      };
      const iterations = ChooseIterations({
        allowLowIterations: this.allowLowIterations,
        configured: this.ctx.config.pbkdf2Iterations,
      });
      const derived = await DeriveBackupKey(passphrase, iterations);
      return SealBackup(derived, BuildContainer(manifest, keyBytes, dbBytes));
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  }

  /** Re-checks a stored backup with the passphrase (checksum, decryption, manifest, integrity, schema). */
  async VerifyBackup(id: string, passphrase: string, actor: ActorContext): Promise<VerifyResult> {
    const entry = this.registry.FindById(id);
    if (!entry || entry.kind !== 'backup' || entry.status === 'started' || entry.status === 'failed') {
      throw AppError.NotFound('Backup not found');
    }
    const result = await InspectBackup({
      filePath: join(this.GetBackupDirectory(), entry.fileName),
      expectedSha256: entry.sha256,
      passphrase,
      allowLowIterations: this.allowLowIterations,
      currentSchemaVersions: CollectSchemaVersions(this.ctx.db),
      currentTables: this.ListTables(),
      currentAuditKey: this.ctx.crypto.keys.auditChainKey,
    });
    result.staged?.Dispose();
    this.ctx.WithTransaction((db) => {
      if (result.ok) this.registry.SetStatus(db, id, 'verified', null);
      this.ctx.ports.audit.Record(
        BuildAuditEvent(
          actor,
          'backup.verify',
          'backup',
          id,
          result.ok
            ? 'backup verified'
            : `backup verification failed at ${result.checks.at(-1)?.name ?? 'start'}`,
          result.ok ? 'success' : 'failure',
        ),
        db,
      );
    });
    return { ok: result.ok, checks: result.checks };
  }

  ListTables(): string[] {
    const rows = this.ctx.db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as Array<{ name: string }>;
    return rows.map((row) => row.name);
  }

  private RecordFailure(id: string, actor: ActorContext, action: string, error: unknown): void {
    const detail = error instanceof AppError ? error.code : 'unexpected error';
    this.ctx.logger.Error('backup failed', { backupId: id, detail });
    try {
      this.ctx.WithTransaction((db) => {
        this.registry.SetStatus(db, id, 'failed', detail);
        this.ctx.ports.audit.Record(
          BuildAuditEvent(actor, action, 'backup', id, `backup failed: ${detail}`, 'failure'),
          db,
        );
      });
    } catch (recordError) {
      this.ctx.logger.Error('could not record backup failure', { backupId: id, error: String(recordError) });
    }
  }
}
