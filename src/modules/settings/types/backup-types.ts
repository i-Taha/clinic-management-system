export type BackupKind = 'backup' | 'restore';
export type BackupStatus = 'started' | 'completed' | 'failed' | 'verified';

export interface BackupRegistryEntry {
  id: string;
  kind: BackupKind;
  fileName: string;
  sizeBytes: number | null;
  sha256: string | null;
  appVersion: string | null;
  status: BackupStatus;
  detail: string | null;
  createdBy: string;
  createdAt: string;
}

/** Stored (encrypted) inside every backup file. */
export interface BackupManifest {
  format: 'CMSBK1';
  createdAt: string;
  appVersion: string;
  /** Highest applied migration version per module code, for example `{ CORE: 1, AUD: 1 }`. */
  schemaVersions: Record<string, number>;
  /** SHA-256 (hex) of the raw SQLite snapshot. */
  dbSha256: string;
  dbBytes: number;
  /** Head hash of the audit chain when AUD exposes it, otherwise null. */
  auditHeadHash: string | null;
  /** True when the master key file is stored in the payload (restore on a new machine). */
  keyIncluded: boolean;
}

export interface VerifyCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface VerifyResult {
  ok: boolean;
  checks: VerifyCheck[];
}

export interface OpenedBackup {
  manifest: BackupManifest;
  dbBytes: Buffer;
  keyBytes: Buffer | null;
}

export interface RestoreOutcome {
  backupId: string;
  restoredFrom: string;
  safetyBackupFile: string;
  restartRequired: boolean;
  keyReplaced: boolean;
  checks: VerifyCheck[];
  warnings: string[];
}
