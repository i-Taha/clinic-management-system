import type { Db } from '../../../shared/db';
import type { AuditFilter, AuditRow } from '../types/audit-types';

const SELECT_COLUMNS = `seq, id, occurred_at AS occurredAt, user_id AS userId, username, role_id AS roleId,
  action, entity_type AS entityType, entity_id AS entityId, outcome, summary, reason,
  source_ip AS sourceIp, break_glass_id AS breakGlassId, prev_hash AS prevHash, row_hash AS rowHash`;

const FILTER_CLAUSES: ReadonlyArray<{ key: keyof AuditFilter; sql: string }> = [
  { key: 'userId', sql: 'user_id = ?' },
  { key: 'action', sql: 'action = ?' },
  { key: 'entityType', sql: 'entity_type = ?' },
  { key: 'entityId', sql: 'entity_id = ?' },
  { key: 'outcome', sql: 'outcome = ?' },
  { key: 'from', sql: 'occurred_at >= ?' },
  { key: 'to', sql: 'occurred_at <= ?' },
];

function BuildWhere(
  filter: AuditFilter,
  beforeSeq?: number,
): { where: string; params: Array<string | number> } {
  const clauses: string[] = [];
  const params: Array<string | number> = [];
  for (const { key, sql } of FILTER_CLAUSES) {
    const value = filter[key];
    if (value !== undefined) {
      clauses.push(sql);
      params.push(value);
    }
  }
  if (beforeSeq !== undefined) {
    clauses.push('seq < ?');
    params.push(beforeSeq);
  }
  return { where: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

/** Insert and select only: no update or delete method exists (BR-AUD-02); the DB triggers back this up. */
export class AuditRepository {
  Insert(db: Db, row: Omit<AuditRow, 'seq'>): number {
    const result = db
      .prepare(
        `INSERT INTO audit_log (id, occurred_at, user_id, username, role_id, action, entity_type, entity_id,
           outcome, summary, reason, source_ip, break_glass_id, prev_hash, row_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.id,
        row.occurredAt,
        row.userId,
        row.username,
        row.roleId,
        row.action,
        row.entityType,
        row.entityId,
        row.outcome,
        row.summary,
        row.reason,
        row.sourceIp,
        row.breakGlassId,
        row.prevHash,
        row.rowHash,
      );
    return Number(result.lastInsertRowid);
  }

  /** Newest row (the chain head) or undefined for an empty log. */
  GetHead(db: Db): Pick<AuditRow, 'seq' | 'rowHash'> | undefined {
    return db.prepare('SELECT seq, row_hash AS rowHash FROM audit_log ORDER BY seq DESC LIMIT 1').get() as
      Pick<AuditRow, 'seq' | 'rowHash'> | undefined;
  }

  Count(db: Db, filter: AuditFilter = {}): number {
    const { where, params } = BuildWhere(filter);
    const row = db.prepare(`SELECT COUNT(*) AS total FROM audit_log ${where}`).get(...params) as {
      total: number;
    };
    return row.total;
  }

  /** Keyset page, newest first: rows with seq < beforeSeq. */
  FindPage(db: Db, filter: AuditFilter, limit: number, beforeSeq?: number): AuditRow[] {
    const { where, params } = BuildWhere(filter, beforeSeq);
    return db
      .prepare(`SELECT ${SELECT_COLUMNS} FROM audit_log ${where} ORDER BY seq DESC LIMIT ?`)
      .all(...params, limit) as AuditRow[];
  }

  /** Ascending chunk used by verification: rows with seq > afterSeq (and <= toSeq when given). */
  FindChunkAscending(db: Db, afterSeq: number, toSeq: number | undefined, limit: number): AuditRow[] {
    if (toSeq === undefined) {
      return db
        .prepare(`SELECT ${SELECT_COLUMNS} FROM audit_log WHERE seq > ? ORDER BY seq ASC LIMIT ?`)
        .all(afterSeq, limit) as AuditRow[];
    }
    return db
      .prepare(`SELECT ${SELECT_COLUMNS} FROM audit_log WHERE seq > ? AND seq <= ? ORDER BY seq ASC LIMIT ?`)
      .all(afterSeq, toSeq, limit) as AuditRow[];
  }

  /** Ascending export chunk honouring the same filters as the viewer. */
  FindFilteredChunkAscending(db: Db, filter: AuditFilter, afterSeq: number, limit: number): AuditRow[] {
    const { where, params } = BuildWhere(filter);
    const glue = where ? `${where} AND seq > ?` : 'WHERE seq > ?';
    return db
      .prepare(`SELECT ${SELECT_COLUMNS} FROM audit_log ${glue} ORDER BY seq ASC LIMIT ?`)
      .all(...params, afterSeq, limit) as AuditRow[];
  }

  /** Hash of the row immediately before `seq` (the previous link), or undefined at the start of the log. */
  GetHashBefore(db: Db, seq: number): string | undefined {
    const row = db
      .prepare('SELECT row_hash AS rowHash FROM audit_log WHERE seq < ? ORDER BY seq DESC LIMIT 1')
      .get(seq) as { rowHash: string } | undefined;
    return row?.rowHash;
  }

  /** Latest recorded verification run (persisted as an `audit.verify` audit row). */
  FindLatestVerification(db: Db): AuditRow | undefined {
    return db
      .prepare(
        `SELECT ${SELECT_COLUMNS} FROM audit_log WHERE action = 'audit.verify' ORDER BY seq DESC LIMIT 1`,
      )
      .get() as AuditRow | undefined;
  }
}
