import type { AuditPort } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import { AuditRepository } from '../repository/audit-repository';
import type { AuditActor, AuditRow, VerifyRange, VerifyResult } from '../types/audit-types';
import { ComputeRowHash, GENESIS_HASH, HashesEqual } from './hash-chain';

const CHUNK_SIZE = 1000;
const repository = new AuditRepository();

/**
 * Walks the chain in ascending order and recomputes every link. Reports the FIRST bad seq. Read-only and pure
 * over the database, so other modules (restore) can reuse it. Cannot detect deletion of the newest rows by
 * itself: compare `HeadHash` with a value remembered elsewhere for that.
 */
function LastSeq(rows: AuditRow[], fallback: number): number {
  return rows[rows.length - 1]?.seq ?? fallback;
}

function CheckRow(row: AuditRow, expectedPrev: string, auditKey: Buffer): VerifyResult['reason'] | undefined {
  if (!HashesEqual(row.prevHash, expectedPrev)) return 'prev_hash_mismatch';
  const { seq: _seq, prevHash, rowHash, ...fields } = row;
  return HashesEqual(rowHash, ComputeRowHash(auditKey, prevHash, fields)) ? undefined : 'row_hash_mismatch';
}

export function VerifyChain(db: Db, auditKey: Buffer, range: VerifyRange = {}): VerifyResult {
  let afterSeq = (range.fromSeq ?? 1) - 1;
  let expectedPrev: string | undefined;
  let checked = 0;
  for (;;) {
    const rows = repository.FindChunkAscending(db, afterSeq, range.toSeq, CHUNK_SIZE);
    if (rows.length === 0) return { ok: true, checked };
    for (const row of rows) {
      expectedPrev ??= repository.GetHashBefore(db, row.seq) ?? GENESIS_HASH;
      const reason = CheckRow(row, expectedPrev, auditKey);
      if (reason) return { ok: false, checked, firstBadSeq: row.seq, firstBadId: row.id, reason };
      expectedPrev = row.rowHash;
      checked += 1;
    }
    afterSeq = LastSeq(rows, afterSeq);
  }
}

/** Current chain head hash (64 zeros for an empty log). */
export function HeadHash(db: Db): string {
  return repository.GetHead(db)?.rowHash ?? GENESIS_HASH;
}

export interface VerifierDeps {
  db: Db;
  auditKey: Buffer;
  audit: AuditPort;
  OnIntegrityFailed: (firstBadSeq: number) => void;
  WithTransaction: <T>(work: (db: Db) => T) => T;
}

/** Runs a verification, records it (the record persists the banner state) and raises AuditIntegrityFailed. */
export class AuditVerifier {
  constructor(private readonly deps: VerifierDeps) {}

  Verify(range: VerifyRange, actor: AuditActor): VerifyResult {
    const result = VerifyChain(this.deps.db, this.deps.auditKey, range);
    const isFull = range.fromSeq === undefined && range.toSeq === undefined;
    const summary = result.ok
      ? `chain valid checked=${result.checked}`
      : `chain broken firstBadSeq=${result.firstBadSeq} checked=${result.checked}`;
    this.deps.WithTransaction((tx) =>
      this.deps.audit.Record(
        {
          action: isFull ? 'audit.verify' : 'audit.verify.range',
          entityType: 'audit_log',
          outcome: result.ok ? 'success' : 'failure',
          summary: isFull ? summary : `${summary} range=${range.fromSeq ?? ''}-${range.toSeq ?? ''}`,
          ...actor,
        },
        tx,
      ),
    );
    if (!result.ok && result.firstBadSeq !== undefined) this.deps.OnIntegrityFailed(result.firstBadSeq);
    return result;
  }
}
