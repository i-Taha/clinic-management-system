import type { Db } from '../../../shared/db';
import type { RevokeReason, SessionRecord } from '../types/auth-types';

export interface NewSessionRow {
  id: string;
  userId: string;
  tokenHash: string;
  csrfTokenHash: string;
  now: string;
  expiresAt: string;
  ipAddress: string | null;
  userAgent: string | null;
}

export class SessionRepository {
  constructor(private readonly db: Db) {}

  Insert(row: NewSessionRow): void {
    this.db
      .prepare(
        `INSERT INTO sessions (id, user_id, token_hash, csrf_token_hash, created_at, last_activity_at,
           expires_at, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.id,
        row.userId,
        row.tokenHash,
        row.csrfTokenHash,
        row.now,
        row.now,
        row.expiresAt,
        row.ipAddress,
        row.userAgent?.slice(0, 200) ?? null,
      );
  }

  FindByTokenHash(tokenHash: string): SessionRecord | undefined {
    return this.db
      .prepare(
        `SELECT id, user_id AS userId, csrf_token_hash AS csrfTokenHash, created_at AS createdAt,
                last_activity_at AS lastActivityAt, expires_at AS expiresAt, revoked_at AS revokedAt
         FROM sessions WHERE token_hash = ?`,
      )
      .get(tokenHash) as SessionRecord | undefined;
  }

  Touch(id: string, now: string): void {
    this.db.prepare('UPDATE sessions SET last_activity_at = ? WHERE id = ?').run(now, id);
  }

  Revoke(id: string, reason: RevokeReason, now: string): void {
    this.db
      .prepare('UPDATE sessions SET revoked_at = ?, revoke_reason = ? WHERE id = ? AND revoked_at IS NULL')
      .run(now, reason, id);
  }

  /** Revokes every open session of a user, optionally keeping one. Returns the number revoked. */
  RevokeAllForUser(userId: string, reason: RevokeReason, now: string, exceptId: string | null): number {
    const result = this.db
      .prepare(
        `UPDATE sessions SET revoked_at = ?, revoke_reason = ?
         WHERE user_id = ? AND revoked_at IS NULL AND (? IS NULL OR id <> ?)`,
      )
      .run(now, reason, userId, exceptId, exceptId);
    return result.changes;
  }

  /** Open sessions of a user, oldest first (used to enforce the concurrent-session cap). */
  ListOpenForUser(userId: string, notExpiredAfter: string): Array<{ id: string }> {
    return this.db
      .prepare(
        `SELECT id FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
         ORDER BY created_at ASC`,
      )
      .all(userId, notExpiredAfter) as Array<{ id: string }>;
  }

  UpdateCsrfHash(id: string, csrfTokenHash: string): void {
    this.db.prepare('UPDATE sessions SET csrf_token_hash = ? WHERE id = ?').run(csrfTokenHash, id);
  }

  /** Removes sessions that ended before the cutoff (reaper). Returns the number deleted. */
  DeleteEndedBefore(cutoff: string): number {
    const result = this.db
      .prepare('DELETE FROM sessions WHERE COALESCE(revoked_at, expires_at) < ?')
      .run(cutoff);
    return result.changes;
  }

  /** Open sessions whose inactivity window elapsed before `idleCutoff` (reaper marks them expired). */
  ExpireIdleBefore(idleCutoff: string, now: string): number {
    const result = this.db
      .prepare(
        `UPDATE sessions SET revoked_at = ?, revoke_reason = 'idle_timeout'
         WHERE revoked_at IS NULL AND last_activity_at < ?`,
      )
      .run(now, idleCutoff);
    return result.changes;
  }
}
