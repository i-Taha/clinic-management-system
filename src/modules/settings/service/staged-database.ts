import Database from 'better-sqlite3';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CollectSchemaVersions } from './backup-container';

/** A decrypted database snapshot written to a private temp folder for verification (never the live file). */
export interface StagedDatabase {
  path: string;
  integrity: string;
  schemaVersions: Record<string, number>;
  tables: string[];
  Dispose(): void;
}

export function CreateTempDirectory(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

/**
 * Writes the snapshot to a temp file, switches it out of WAL mode (so it is one self-contained file) and runs
 * `PRAGMA integrity_check`. Throws only for unreadable files; a failed check is reported in `integrity`.
 */
export function StageDatabase(dbBytes: Buffer): StagedDatabase {
  const directory = CreateTempDirectory('cms-staged-');
  const path = join(directory, 'snapshot.db');
  const Dispose = (): void => rmSync(directory, { recursive: true, force: true });
  try {
    writeFileSync(path, dbBytes, { mode: 0o600 });
    const db = new Database(path);
    try {
      db.pragma('journal_mode = DELETE');
      const integrity = String(db.pragma('integrity_check', { simple: true }));
      const hasMigrations = db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'schema_migrations'").get();
      const tables = db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
        )
        .all() as Array<{ name: string }>;
      return {
        path,
        integrity,
        schemaVersions: hasMigrations ? CollectSchemaVersions(db) : {},
        tables: tables.map((row) => row.name),
        Dispose,
      };
    } finally {
      db.close();
    }
  } catch (error) {
    Dispose();
    throw error;
  }
}
