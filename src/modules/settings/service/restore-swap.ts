import type { Db } from '../../../shared/db';

/** Tables that describe operations on backup files rather than clinic data; a restore never overwrites them. */
const PRESERVED_TABLES: ReadonlySet<string> = new Set(['backups_registry']);
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

interface TriggerRow {
  name: string;
  sql: string;
}

function Quote(identifier: string): string {
  if (!IDENTIFIER.test(identifier)) throw new Error('unsafe identifier in schema');
  return `"${identifier}"`;
}

function ListMainTables(db: Db): string[] {
  const rows = db
    .prepare(
      `SELECT name FROM main.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
    )
    .all() as Array<{ name: string }>;
  return rows.map((row) => row.name);
}

function ColumnList(db: Db, table: string): string {
  const columns = db.prepare(`SELECT name FROM pragma_table_info(?, 'main')`).all(table) as Array<{
    name: string;
  }>;
  return columns.map((column) => Quote(column.name)).join(', ');
}

function CopyTable(db: Db, table: string): void {
  const columns = ColumnList(db, table);
  db.exec(`DELETE FROM main.${Quote(table)}`);
  db.exec(`INSERT INTO main.${Quote(table)} (${columns}) SELECT ${columns} FROM restored.${Quote(table)}`);
}

function CopySequences(db: Db): void {
  const hasSequence = (schema: 'main' | 'restored'): boolean =>
    db.prepare(`SELECT 1 FROM ${schema}.sqlite_master WHERE name = 'sqlite_sequence'`).get() !== undefined;
  if (!hasSequence('main')) return;
  db.exec('DELETE FROM main.sqlite_sequence');
  if (hasSequence('restored'))
    db.exec('INSERT INTO main.sqlite_sequence SELECT name, seq FROM restored.sqlite_sequence');
}

/**
 * Replaces the CONTENT of the live database with the content of a verified snapshot, in ONE transaction, on the
 * connection every module already holds (a live better-sqlite3 handle cannot be closed and re-opened without
 * restarting the process). Steps: ATTACH snapshot -> foreign_keys OFF -> BEGIN -> drop triggers (append-only audit
 * triggers would block DELETE) -> replace every table -> re-create triggers -> `beforeCommit` hook (audit and
 * registry rows) -> foreign_key_check -> COMMIT. Any error rolls back, including the trigger DDL, so a failed
 * restore leaves the current database untouched.
 */
export function SwapDatabaseContent(db: Db, snapshotPath: string, beforeCommit: (db: Db) => void): void {
  db.prepare('ATTACH DATABASE ? AS restored').run(snapshotPath);
  db.pragma('foreign_keys = OFF');
  try {
    const swap = db.transaction(() => {
      const triggers = db
        .prepare("SELECT name, sql FROM main.sqlite_master WHERE type = 'trigger' AND sql IS NOT NULL")
        .all() as TriggerRow[];
      for (const trigger of triggers) db.exec(`DROP TRIGGER main.${Quote(trigger.name)}`);
      for (const table of ListMainTables(db)) {
        if (!PRESERVED_TABLES.has(table)) CopyTable(db, table);
      }
      CopySequences(db);
      for (const trigger of triggers) db.exec(trigger.sql);
      beforeCommit(db);
      const violations = (db.pragma('foreign_key_check') as Array<{ table: string }>).filter(
        (row) => !PRESERVED_TABLES.has(row.table),
      );
      if (violations.length > 0) throw new Error('restored data violates foreign keys');
    });
    swap();
  } finally {
    db.pragma('foreign_keys = ON');
    db.exec('DETACH DATABASE restored');
  }
  db.pragma('wal_checkpoint(TRUNCATE)');
}
