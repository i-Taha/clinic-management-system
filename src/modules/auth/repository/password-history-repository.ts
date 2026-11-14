import type { Db } from '../../../shared/db';

export class PasswordHistoryRepository {
  constructor(private readonly db: Db) {}

  Add(id: string, userId: string, passwordHash: string, now: string): void {
    this.db
      .prepare('INSERT INTO password_history (id, user_id, password_hash, created_at) VALUES (?, ?, ?, ?)')
      .run(id, userId, passwordHash, now);
  }

  /** Most recent hashes first (the current password is stored too, so depth 5 = current + 4 previous). */
  Recent(userId: string, depth: number): string[] {
    return (
      this.db
        .prepare(
          'SELECT password_hash AS hash FROM password_history WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?',
        )
        .all(userId, depth) as Array<{ hash: string }>
    ).map((row) => row.hash);
  }

  /** Keeps only the newest `keep` rows for the user. */
  Trim(userId: string, keep: number): void {
    this.db
      .prepare(
        `DELETE FROM password_history WHERE user_id = ? AND rowid NOT IN
           (SELECT rowid FROM password_history WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?)`,
      )
      .run(userId, userId, keep);
  }
}
