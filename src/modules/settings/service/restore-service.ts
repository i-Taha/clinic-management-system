import { existsSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AppError } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { BackupRegistryRepository } from '../repository/backup-registry-repository';
import type { BackupManifest, OpenedBackup, RestoreOutcome } from '../types/backup-types';
import type { ActorContext } from '../types/settings-types';
import { BuildAuditEvent } from './audit-events';
import { CountAuditRows, ReadHeadHash } from './audit-anchor';
import type { BackupService } from './backup-service';
import { BuildContainer, CollectSchemaVersions, Sha256Hex } from './backup-container';
import { ChooseIterations, DeriveBackupKey, SealBackup, type DerivedBackupKey } from './backup-crypto';
import { BuildBackupFileName, MASTER_KEY_FILE, ReadMasterKeyFile, WriteFileAtomically } from './backup-files';
import { InspectBackup, type InspectFailure, type InspectResult } from './backup-inspector';
import type { MaintenanceState } from './maintenance-state';
import { SwapDatabaseContent } from './restore-swap';

const FAILURE_RESPONSES: Record<InspectFailure, { status: number; code: string; message: string }> = {
  MISSING: {
    status: 404,
    code: 'BACKUP_NOT_FOUND',
    message: 'The backup file was not found in the backup folder.',
  },
  CHECKSUM: {
    status: 422,
    code: 'BACKUP_CHECKSUM_FAILED',
    message: 'Backup file is damaged or has been modified.',
  },
  FORMAT: { status: 422, code: 'BACKUP_INVALID', message: 'This is not a valid clinic backup file.' },
  PASSPHRASE: {
    status: 422,
    code: 'BACKUP_WRONG_PASSPHRASE',
    message: 'The passphrase is wrong, or the backup file is damaged.',
  },
  AUDIT: {
    status: 422,
    code: 'BACKUP_AUDIT_CHAIN_FAILED',
    message:
      'The audit log inside the backup failed verification (broken chain or head hash mismatch). The restore was refused.',
  },
  CONTENT: { status: 422, code: 'BACKUP_INVALID', message: 'The backup content is damaged.' },
  INTEGRITY: {
    status: 422,
    code: 'BACKUP_INTEGRITY_FAILED',
    message: 'The database inside the backup failed its integrity check.',
  },
  SCHEMA: {
    status: 422,
    code: 'BACKUP_SCHEMA_MISMATCH',
    message: 'The backup was made with a different database schema version and cannot be restored here.',
  },
};

/**
 * Restore with verification (US-SET-004, BR-SET-03): maintenance mode -> checksum -> decrypt to temp ->
 * integrity + schema check -> automatic safety backup -> atomic in-place swap -> audit. Any failure before the
 * swap leaves the current database untouched; a failure inside the swap transaction rolls it back.
 */
export class RestoreService {
  constructor(
    private readonly ctx: ModuleContext,
    private readonly registry: BackupRegistryRepository,
    private readonly backups: BackupService,
    private readonly maintenance: MaintenanceState,
    private readonly onRestored: () => void,
  ) {}

  async Restore(
    input: { fileName: string; passphrase: string },
    actor: ActorContext,
  ): Promise<RestoreOutcome> {
    if (!this.maintenance.Enter(this.ctx.clock.NowIso())) {
      throw AppError.Conflict('OPERATION_IN_PROGRESS', 'Another backup or restore is already running.');
    }
    let inspected: InspectResult | null = null;
    try {
      const directory = this.backups.GetBackupDirectory();
      inspected = await this.Inspect(directory, input);
      if (!inspected.ok || !inspected.opened || !inspected.staged) {
        throw this.RejectRestore(inspected, input.fileName, actor);
      }
      const safetyKey = await DeriveBackupKey(
        input.passphrase,
        ChooseIterations({
          allowLowIterations: this.backups.allowLowIterations,
          configured: this.ctx.config.pbkdf2Iterations,
        }),
      );
      const outcome = this.SafetyBackupAndSwap(input.fileName, directory, inspected, safetyKey, actor);
      this.onRestored();
      this.ctx.Publish('RestoreCompleted', { backupId: outcome.backupId });
      return outcome;
    } catch (error) {
      if (!(error instanceof AppError)) {
        this.ctx.logger.Error('restore failed; current database unchanged', { error: String(error) });
        this.RecordRestoreFailure(actor, input.fileName, 'unexpected error');
        throw new AppError(
          500,
          'RESTORE_FAILED',
          'The restore failed. The current data has not been changed.',
        );
      }
      throw error;
    } finally {
      inspected?.staged?.Dispose();
      this.maintenance.Leave();
    }
  }

  private Inspect(
    directory: string,
    input: { fileName: string; passphrase: string },
  ): Promise<InspectResult> {
    return InspectBackup({
      filePath: join(directory, input.fileName),
      expectedSha256: this.registry.FindBackupByFileName(input.fileName)?.sha256 ?? null,
      passphrase: input.passphrase,
      allowLowIterations: this.backups.allowLowIterations,
      currentSchemaVersions: CollectSchemaVersions(this.ctx.db),
      currentTables: this.backups.ListTables(),
      currentAuditKey: this.ctx.crypto.keys.auditChainKey,
    });
  }

  private RejectRestore(result: InspectResult, fileName: string, actor: ActorContext): AppError {
    const response = FAILURE_RESPONSES[result.failure ?? 'CONTENT'];
    this.RecordRestoreFailure(actor, fileName, response.code);
    return new AppError(response.status, response.code, response.message, undefined, {
      checks: result.checks,
    });
  }

  private RecordRestoreFailure(actor: ActorContext, fileName: string, detail: string): void {
    const id = this.ctx.ids.NewId();
    this.ctx.WithTransaction((db) => {
      this.registry.Insert(db, {
        id,
        kind: 'restore',
        fileName,
        status: 'failed',
        appVersion: this.ctx.config.appVersion,
        detail,
        createdBy: actor.userId,
        createdAt: this.ctx.clock.NowIso(),
      });
      this.ctx.ports.audit.Record(
        BuildAuditEvent(
          actor,
          'backup.restore',
          'backup',
          id,
          `restore of ${fileName} rejected: ${detail}`,
          'failure',
        ),
        db,
      );
    });
  }

  /** Synchronous critical section: no request can interleave between the safety snapshot and the swap. */
  private SafetyBackupAndSwap(
    fileName: string,
    directory: string,
    inspected: InspectResult,
    safetyKey: DerivedBackupKey,
    actor: ActorContext,
  ): RestoreOutcome {
    const opened = inspected.opened as OpenedBackup;
    const liveAuditRows = CountAuditRows(this.ctx.db);
    const safetyFile = this.WriteSafetyBackup(directory, safetyKey, actor);
    const stagedKeyPath = this.StageKeyReplacement(opened);
    const restoreId = this.ctx.ids.NewId();
    try {
      SwapDatabaseContent(this.ctx.db, (inspected.staged as { path: string }).path, (db) => {
        this.registry.Insert(db, {
          id: restoreId,
          kind: 'restore',
          fileName,
          status: 'completed',
          appVersion: this.ctx.config.appVersion,
          detail: `safety backup ${safetyFile}`,
          createdBy: actor.userId,
          createdAt: this.ctx.clock.NowIso(),
        });
        this.ctx.ports.audit.Record(
          BuildAuditEvent(
            actor,
            'backup.restore',
            'backup',
            restoreId,
            `restored from ${fileName}; safety backup ${safetyFile}; backup created ${opened.manifest.createdAt}`,
          ),
          db,
        );
      });
    } catch (error) {
      if (stagedKeyPath) rmSync(stagedKeyPath, { force: true });
      this.RecordRestoreFailure(actor, fileName, 'swap rolled back');
      throw new AppError(
        500,
        'RESTORE_FAILED',
        'The restore failed and was rolled back. The current data has not been changed.',
        undefined,
        { cause: error instanceof Error ? error.name : 'error' },
      );
    }
    // minus the backup.restore row the swap itself appended
    const warnings = this.LostAuditWarnings(liveAuditRows, safetyFile);
    const keyReplaced = this.CommitKeyReplacement(stagedKeyPath, warnings);
    return {
      backupId: restoreId,
      restoredFrom: fileName,
      safetyBackupFile: safetyFile,
      restartRequired: keyReplaced,
      keyReplaced,
      checks: inspected.checks,
      warnings,
    };
  }

  /** Audit rows newer than the backup disappear from the live log; they stay in the safety backup (F-03). */
  private LostAuditWarnings(liveAuditRows: number, safetyFile: string): string[] {
    // minus the backup.restore row the swap itself appended
    const lost = liveAuditRows - Math.max(0, CountAuditRows(this.ctx.db) - 1);
    if (lost <= 0) return [];
    return [
      `${lost} audit rows written after the backup are not in the restored log; they are kept in the safety backup ${safetyFile}.`,
    ];
  }

  private WriteSafetyBackup(directory: string, key: DerivedBackupKey, actor: ActorContext): string {
    const id = this.ctx.ids.NewId();
    const fileName = BuildBackupFileName('pre-restore', this.ctx.clock.Now(), id);
    const dbBytes = this.ctx.db.serialize();
    const keyBytes = ReadMasterKeyFile(this.ctx.config.keysDir);
    const manifest: BackupManifest = {
      format: 'CMSBK1',
      createdAt: this.ctx.clock.NowIso(),
      appVersion: this.ctx.config.appVersion,
      schemaVersions: CollectSchemaVersions(this.ctx.db),
      dbSha256: Sha256Hex(dbBytes),
      dbBytes: dbBytes.length,
      auditHeadHash: ReadHeadHash(this.ctx.db),
      keyIncluded: keyBytes !== null,
    };
    const fileBytes = SealBackup(key, BuildContainer(manifest, keyBytes, dbBytes));
    WriteFileAtomically(join(directory, fileName), fileBytes);
    this.ctx.WithTransaction((db) => {
      this.registry.Insert(db, {
        id,
        kind: 'backup',
        fileName,
        status: 'completed',
        appVersion: this.ctx.config.appVersion,
        detail: 'automatic safety backup before restore',
        createdBy: actor.userId,
        createdAt: this.ctx.clock.NowIso(),
      });
      this.registry.Complete(db, id, {
        sizeBytes: fileBytes.length,
        sha256: Sha256Hex(fileBytes),
        status: 'completed',
      });
    });
    return fileName;
  }

  /** Writes the backup's master key next to the live one (not yet active); null when no replacement is needed. */
  private StageKeyReplacement(opened: OpenedBackup): string | null {
    const current = ReadMasterKeyFile(this.ctx.config.keysDir);
    if (!opened.keyBytes || (current && current.equals(opened.keyBytes))) return null;
    const stagedPath = join(this.ctx.config.keysDir, `${MASTER_KEY_FILE}.restore-staged`);
    writeFileSync(stagedPath, opened.keyBytes, { mode: 0o600 });
    return stagedPath;
  }

  /** After the database swap: keep the previous key as `master.key.pre-restore-*`, then activate the restored key. */
  private CommitKeyReplacement(stagedPath: string | null, warnings: string[]): boolean {
    if (!stagedPath) return false;
    const livePath = join(this.ctx.config.keysDir, MASTER_KEY_FILE);
    try {
      if (existsSync(livePath)) {
        renameSync(livePath, `${livePath}.pre-restore-${this.ctx.clock.Now().getTime()}`);
      }
      renameSync(stagedPath, livePath);
      return true;
    } catch (error) {
      this.ctx.logger.Error('restored database committed but key file could not be replaced', {
        error: String(error),
      });
      warnings.push(
        `The restored encryption key was left as ${MASTER_KEY_FILE}.restore-staged; copy it over ${MASTER_KEY_FILE} before restarting.`,
      );
      return false;
    }
  }
}
