import Database from 'better-sqlite3';
import type { Db } from '../../../shared/db';
import { DeriveKeys } from '../../../shared/crypto';
import { HeadHash, VerifyChain } from '../../audit';

export interface AuditCheckOutcome {
  ok: boolean;
  detail: string;
}

function HasAuditTable(db: Db): boolean {
  return db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'audit_log'").get() !== undefined;
}

/** Chain head hash of a database handle; null when the database has no audit table. */
export function ReadHeadHash(db: Db): string | null {
  return HasAuditTable(db) ? HeadHash(db) : null;
}

/** Chain head hash of a snapshot file (taken from the snapshot itself, never from the moving live database). */
export function ReadSnapshotHeadHash(snapshotPath: string): string | null {
  const snapshot = new Database(snapshotPath, { readonly: true });
  try {
    return ReadHeadHash(snapshot);
  } finally {
    snapshot.close();
  }
}

export function CountAuditRows(db: Db): number {
  if (!HasAuditTable(db)) return 0;
  return (db.prepare('SELECT COUNT(*) AS total FROM audit_log').get() as { total: number }).total;
}

/** The master key file holds base64 text; null when it is not a 32 byte key. */
function ParseAuditKey(keyFileBytes: Buffer): Buffer | null {
  const master = Buffer.from(keyFileBytes.toString('utf8').trim(), 'base64');
  return master.length === 32 ? DeriveKeys(master).auditChainKey : null;
}

/**
 * Restore guard (F-03, threat T-08): the audit chain inside a backup must verify with the backup's own key and its
 * head hash must equal the one the manifest recorded at backup time. Otherwise the backup is refused.
 * Returns ok for a snapshot without an audit table (nothing to verify).
 */
export function CheckSnapshotAudit(input: {
  snapshotPath: string;
  manifestHeadHash: string | null;
  backupKeyBytes: Buffer | null;
  liveAuditKey: Buffer;
}): AuditCheckOutcome {
  const key = input.backupKeyBytes ? ParseAuditKey(input.backupKeyBytes) : input.liveAuditKey;
  if (!key) return { ok: false, detail: 'The encryption key stored in the backup is not valid.' };
  const snapshot = new Database(input.snapshotPath, { readonly: true });
  try {
    if (!HasAuditTable(snapshot)) return { ok: true, detail: 'No audit log in the backup.' };
    const chain = VerifyChain(snapshot, key);
    if (!chain.ok) {
      return { ok: false, detail: `Audit chain is broken at sequence ${chain.firstBadSeq ?? 'unknown'}.` };
    }
    const head = HeadHash(snapshot);
    if (input.manifestHeadHash === null) {
      return { ok: false, detail: 'The backup manifest has no audit head hash to compare.' };
    }
    if (input.manifestHeadHash !== head) {
      return { ok: false, detail: 'Audit head hash differs from the backup manifest.' };
    }
    return { ok: true, detail: `Audit chain valid (${chain.checked} rows) and matches the manifest.` };
  } finally {
    snapshot.close();
  }
}
