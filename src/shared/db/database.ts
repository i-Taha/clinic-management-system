import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type Db = Database.Database;

/**
 * Opens the embedded SQLite database with the pragmas required by the architecture:
 * WAL (file DBs only), foreign keys ON, busy timeout. Use ':memory:' for tests.
 */
export function OpenDatabase(dbPath: string): Db {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  if (dbPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = NORMAL');
  }
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  return db;
}

/** Quick integrity probe used at startup (architecture 3.3 step 4). */
export function QuickCheck(db: Db): boolean {
  return db.pragma('quick_check', { simple: true }) === 'ok';
}

/** Returns true when the table exists and holds at least one row. */
export function TableHasRows(db: Db, tableName: string): boolean {
  const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(tableName);
  if (!exists) return false;
  // tableName is an internal constant, never user input; identifier is validated below.
  if (!/^[a-z_][a-z0-9_]*$/.test(tableName)) throw new Error('invalid table name');
  return db.prepare(`SELECT 1 FROM ${tableName} LIMIT 1`).get() !== undefined;
}
