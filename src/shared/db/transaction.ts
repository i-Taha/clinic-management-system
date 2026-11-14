import type { Db } from './database';

/**
 * Runs `work` inside a single SQLite transaction (nested calls use savepoints).
 * Services own the transaction; business change + audit row commit or roll back together.
 */
export function WithTransaction<T>(db: Db, work: (db: Db) => T): T {
  const run = db.transaction(() => work(db));
  return run();
}
