import type { AuditEventInput, AuditPort, ClockPort, IdPort } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import type { AuditRepository } from '../repository/audit-repository';
import type { AuditHashedFields } from '../types/audit-types';
import { ComputeRowHash, GENESIS_HASH } from './hash-chain';

const MAX_SHORT = 200;
const MAX_TEXT = 500;

function Clip(value: string | null | undefined, max: number): string | null {
  if (value === undefined || value === null) return null;
  return value.length > max ? value.slice(0, max) : value;
}

export interface AuditWriterDeps {
  db: Db;
  repository: AuditRepository;
  auditKey: Buffer;
  clock: ClockPort;
  ids: IdPort;
}

/**
 * AuditPort implementation. Appends one hash-chained row in the caller's transaction when a transaction
 * handle is passed (rollback means no orphan row). Errors propagate (fail closed, BR-AUD-07).
 *
 * Serialization: better-sqlite3 is synchronous on a single connection, so reading the chain head and inserting
 * happen in one uninterrupted critical section. The head is always read from the table (never cached), which keeps
 * the chain correct when an enclosing transaction rolls back.
 */
export class AuditWriter implements AuditPort {
  constructor(private readonly deps: AuditWriterDeps) {}

  Record(event: AuditEventInput, db?: Db): void {
    if (!event.action || event.action.trim() === '') throw new Error('audit event requires an action');
    const handle = db ?? this.deps.db;
    const append = (): void => this.Append(handle, event);
    if (handle.inTransaction) append();
    else handle.transaction(append)();
  }

  private Append(db: Db, event: AuditEventInput): void {
    const fields: AuditHashedFields = {
      id: this.deps.ids.NewId(),
      occurredAt: this.deps.clock.NowIso(),
      userId: Clip(event.userId, MAX_SHORT),
      username: Clip(event.username, MAX_SHORT),
      roleId: Clip(event.roleId, MAX_SHORT),
      action: event.action.slice(0, MAX_SHORT),
      entityType: Clip(event.entityType, MAX_SHORT),
      entityId: Clip(event.entityId, MAX_SHORT),
      outcome: event.outcome,
      summary: Clip(event.summary, MAX_TEXT),
      reason: Clip(event.reason, MAX_TEXT),
      sourceIp: Clip(event.sourceIp, MAX_SHORT),
      breakGlassId: Clip(event.breakGlassId, MAX_SHORT),
    };
    const prevHash = this.deps.repository.GetHead(db)?.rowHash ?? GENESIS_HASH;
    const rowHash = ComputeRowHash(this.deps.auditKey, prevHash, fields);
    this.deps.repository.Insert(db, { ...fields, prevHash, rowHash });
  }
}
