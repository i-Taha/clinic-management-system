import type { Db } from '../db';

export type AuditOutcome = 'success' | 'denied' | 'failure';

export interface AuditEventInput {
  /** e.g. 'patient.read', 'auth.login.failed' */
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  outcome: AuditOutcome;
  /** PHI-free description: IDs and field NAMES only (G-06). */
  summary?: string | null;
  reason?: string | null;
  userId?: string | null;
  username?: string | null;
  roleId?: string | null;
  sourceIp?: string | null;
  breakGlassId?: string | null;
}

/**
 * Audit sink implemented by the AUD module. `Record` is synchronous so that it can run in the SAME
 * database transaction as the business change (pass the transaction's db handle); rollback => no orphan audit row.
 */
export interface AuditPort {
  Record(event: AuditEventInput, db?: Db): void;
}
