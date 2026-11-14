import type { Db } from '../../../shared/db';
import type { BreakGlassRecord, ReviewOutcome } from '../types/auth-types';

const SELECT = `
  SELECT b.id AS id, b.user_id AS userId, u.display_name AS userDisplayName, b.patient_id AS patientId,
         b.reason AS reason, b.started_at AS startedAt, b.ended_at AS endedAt, b.reviewed_by AS reviewedBy,
         b.reviewed_at AS reviewedAt, b.review_outcome AS reviewOutcome, b.review_note AS reviewNote
  FROM break_glass_events b JOIN users u ON u.id = b.user_id`;

export interface NewBreakGlassRow {
  id: string;
  userId: string;
  patientId: string;
  reason: string;
  startedAt: string;
}

export class BreakGlassRepository {
  constructor(private readonly db: Db) {}

  Insert(row: NewBreakGlassRow): void {
    this.db
      .prepare(
        'INSERT INTO break_glass_events (id, user_id, patient_id, reason, started_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(row.id, row.userId, row.patientId, row.reason, row.startedAt);
  }

  FindById(id: string): BreakGlassRecord | undefined {
    return this.db.prepare(`${SELECT} WHERE b.id = ?`).get(id) as BreakGlassRecord | undefined;
  }

  /** The user's open (not ended) event that started at or after `earliestStart`, newest first. */
  FindActiveForUser(userId: string, earliestStart: string): BreakGlassRecord | undefined {
    return this.db
      .prepare(
        `${SELECT} WHERE b.user_id = ? AND b.ended_at IS NULL AND b.started_at >= ? ORDER BY b.started_at DESC`,
      )
      .get(userId, earliestStart) as BreakGlassRecord | undefined;
  }

  /** Open events of a user regardless of age (closed implicitly when a new one starts). */
  ListOpenForUser(userId: string): BreakGlassRecord[] {
    return this.db
      .prepare(`${SELECT} WHERE b.user_id = ? AND b.ended_at IS NULL`)
      .all(userId) as BreakGlassRecord[];
  }

  End(id: string, now: string): void {
    this.db
      .prepare('UPDATE break_glass_events SET ended_at = ? WHERE id = ? AND ended_at IS NULL')
      .run(now, id);
  }

  List(reviewed: boolean | null, limit: number, offset: number): { rows: BreakGlassRecord[]; total: number } {
    const flag = reviewed === null ? null : reviewed ? 1 : 0;
    const where = `WHERE (? IS NULL OR (b.reviewed_at IS NOT NULL) = ?)`;
    const rows = this.db
      .prepare(`${SELECT} ${where} ORDER BY b.started_at DESC LIMIT ? OFFSET ?`)
      .all(flag, flag, limit, offset) as BreakGlassRecord[];
    const count = this.db
      .prepare(`SELECT COUNT(*) AS total FROM break_glass_events b ${where}`)
      .get(flag, flag) as { total: number };
    return { rows, total: count.total };
  }

  SetReview(id: string, reviewerId: string, now: string, outcome: ReviewOutcome, note: string | null): void {
    this.db
      .prepare(
        'UPDATE break_glass_events SET reviewed_by = ?, reviewed_at = ?, review_outcome = ?, review_note = ? WHERE id = ?',
      )
      .run(reviewerId, now, outcome, note, id);
  }
}
