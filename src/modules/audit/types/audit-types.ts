import type { AuditOutcome } from '../../../shared/contracts';

/** Row as stored in `audit_log` (camelCase aliases of the snake_case columns). */
export interface AuditRow {
  seq: number;
  id: string;
  occurredAt: string;
  userId: string | null;
  username: string | null;
  roleId: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  outcome: AuditOutcome;
  summary: string | null;
  reason: string | null;
  sourceIp: string | null;
  breakGlassId: string | null;
  prevHash: string;
  rowHash: string;
}

/** The fields covered by the row hash (everything except seq and the hashes themselves). */
export type AuditHashedFields = Omit<AuditRow, 'seq' | 'prevHash' | 'rowHash'>;

export interface AuditFilter {
  userId?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  outcome?: AuditOutcome;
  /** Inclusive ISO-8601 bounds on occurred_at. */
  from?: string;
  to?: string;
}

export interface AuditPage {
  items: AuditRow[];
  /** Cursor for the next page (pass as `after`), or null when there is no more data. */
  nextAfter: number | null;
}

export interface VerifyRange {
  fromSeq?: number;
  toSeq?: number;
}

export interface VerifyResult {
  ok: boolean;
  checked: number;
  firstBadSeq?: number;
  firstBadId?: string;
  reason?: 'prev_hash_mismatch' | 'row_hash_mismatch';
}

export type IntegrityState = 'unknown' | 'ok' | 'failed';

/** Data behind the persistent integrity banner and the status panel. */
export interface IntegrityStatus {
  state: IntegrityState;
  lastVerifiedAt: string | null;
  lastChecked: number | null;
  firstBadSeq: number | null;
  headSeq: number | null;
  headHash: string;
  totalEntries: number;
}

/** Who performed a request (taken from the session; stored as snapshots on the audit row). */
export interface AuditActor {
  userId: string | null;
  username: string | null;
  roleId: string | null;
  sourceIp: string | null;
}
