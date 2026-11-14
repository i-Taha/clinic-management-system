import { readFileSync } from 'node:fs';
import { BackupCryptoError, OpenBackupFile } from './backup-crypto';
import { ParseContainer, Sha256Hex, SameSchemaVersions } from './backup-container';
import { CheckSnapshotAudit } from './audit-anchor';
import { StageDatabase, type StagedDatabase } from './staged-database';
import type { OpenedBackup, VerifyCheck } from '../types/backup-types';

export type InspectFailure =
  'MISSING' | 'CHECKSUM' | 'FORMAT' | 'PASSPHRASE' | 'CONTENT' | 'INTEGRITY' | 'SCHEMA' | 'AUDIT';

export interface InspectInput {
  filePath: string;
  /** SHA-256 recorded in the registry; null when the file was not created by this installation. */
  expectedSha256: string | null;
  passphrase: string;
  allowLowIterations: boolean;
  currentSchemaVersions: Record<string, number>;
  currentTables: string[];
  /** Audit chain key of the running installation (used when the backup carries no key). */
  currentAuditKey: Buffer;
}

export interface InspectResult {
  ok: boolean;
  checks: VerifyCheck[];
  failure?: InspectFailure;
  opened?: OpenedBackup;
  /** Present only when ok; the caller must call `Dispose()`. */
  staged?: StagedDatabase;
}

const pass = (name: string, detail: string): VerifyCheck => ({ name, ok: true, detail });
const fail = (name: string, detail: string): VerifyCheck => ({ name, ok: false, detail });

function Failed(checks: VerifyCheck[], check: VerifyCheck, failure: InspectFailure): InspectResult {
  return { ok: false, checks: [...checks, check], failure };
}

function ReadFileOrNull(filePath: string): Buffer | null {
  try {
    return readFileSync(filePath);
  } catch {
    return null;
  }
}

/**
 * Verifies a backup WITHOUT touching the live database: file checksum, decryption (GCM authentication),
 * manifest hash, `PRAGMA integrity_check` on a temp copy and schema-version compatibility.
 * Used by both the verify endpoint and the restore flow. Stops at the first failing check.
 */
export async function InspectBackup(input: InspectInput): Promise<InspectResult> {
  const checks: VerifyCheck[] = [];
  const file = ReadFileOrNull(input.filePath);
  if (!file) return Failed(checks, fail('file', 'Backup file not found or unreadable.'), 'MISSING');
  checks.push(pass('file', `${file.length} bytes`));

  if (input.expectedSha256 !== null) {
    if (Sha256Hex(file) !== input.expectedSha256) {
      return Failed(checks, fail('checksum', 'Backup file is damaged or has been modified.'), 'CHECKSUM');
    }
    checks.push(pass('checksum', 'File SHA-256 matches the registry.'));
  } else {
    checks.push(pass('checksum', 'File is not in the registry; integrity relies on the encryption tag.'));
  }

  let container: Buffer;
  try {
    container = await OpenBackupFile(file, input.passphrase, input.allowLowIterations);
  } catch (error) {
    if (error instanceof BackupCryptoError) {
      const kind: InspectFailure = error.reason === 'WRONG_PASSPHRASE_OR_DAMAGED' ? 'PASSPHRASE' : 'FORMAT';
      return Failed(checks, fail('decrypt', error.message), kind);
    }
    throw error;
  }
  checks.push(pass('decrypt', 'Decrypted and authenticated.'));

  let opened: OpenedBackup;
  try {
    opened = ParseContainer(container);
  } catch {
    return Failed(checks, fail('manifest', 'Backup content is malformed.'), 'CONTENT');
  }
  if (Sha256Hex(opened.dbBytes) !== opened.manifest.dbSha256) {
    return Failed(checks, fail('manifest', 'Database hash does not match the manifest.'), 'CONTENT');
  }
  checks.push(pass('manifest', `created ${opened.manifest.createdAt}, app ${opened.manifest.appVersion}`));

  return InspectDatabase(input, opened, checks);
}

function InspectDatabase(input: InspectInput, opened: OpenedBackup, checks: VerifyCheck[]): InspectResult {
  let staged: StagedDatabase;
  try {
    staged = StageDatabase(opened.dbBytes);
  } catch {
    return Failed(checks, fail('integrity', 'The database inside the backup cannot be opened.'), 'INTEGRITY');
  }
  if (staged.integrity !== 'ok') {
    staged.Dispose();
    return Failed(checks, fail('integrity', 'PRAGMA integrity_check failed.'), 'INTEGRITY');
  }
  checks.push(pass('integrity', 'PRAGMA integrity_check: ok'));

  const sameTables =
    JSON.stringify([...staged.tables].sort()) === JSON.stringify([...input.currentTables].sort());
  if (!SameSchemaVersions(staged.schemaVersions, input.currentSchemaVersions) || !sameTables) {
    staged.Dispose();
    return Failed(
      checks,
      fail(
        'schema',
        'The backup was made with a different database schema version; it cannot be restored here.',
      ),
      'SCHEMA',
    );
  }
  checks.push(pass('schema', 'Schema versions match the running application.'));

  const audit = CheckSnapshotAudit({
    snapshotPath: staged.path,
    manifestHeadHash: opened.manifest.auditHeadHash,
    backupKeyBytes: opened.keyBytes,
    liveAuditKey: input.currentAuditKey,
  });
  if (!audit.ok) {
    staged.Dispose();
    return Failed(checks, fail('audit', audit.detail), 'AUDIT');
  }
  checks.push(pass('audit', audit.detail));
  return { ok: true, checks, opened, staged };
}
