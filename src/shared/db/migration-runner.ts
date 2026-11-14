import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Db } from './database';
import { MIGRATION_ORDER, CORE_MIGRATION_MODULES, type MigrationModuleCode } from './migration-order';

export interface MigrationResult {
  module: MigrationModuleCode;
  status: 'ok' | 'failed';
  applied: string[];
  skipped: number;
  error?: string;
}

export interface MigrationReport {
  results: MigrationResult[];
  /** True when every core module (CORE, AUD, AUT) migrated fine. */
  coreOk: boolean;
  failedModules: MigrationModuleCode[];
}

const MIGRATION_FILE = /^(\d{3})-([a-z0-9-]+)\.sql$/;

const SCHEMA_MIGRATIONS_DDL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  module      TEXT NOT NULL,
  version     INTEGER NOT NULL,
  name        TEXT NOT NULL,
  applied_at  TEXT NOT NULL,
  checksum    TEXT NOT NULL,
  PRIMARY KEY (module, version)
);`;

function Checksum(sql: string): string {
  return createHash('sha256').update(sql, 'utf8').digest('hex');
}

function ApplyModule(db: Db, root: string, code: MigrationModuleCode): MigrationResult {
  const result: MigrationResult = { module: code, status: 'ok', applied: [], skipped: 0 };
  const dir = join(root, code);
  if (!existsSync(dir)) return result;

  const files = readdirSync(dir)
    .filter((name) => MIGRATION_FILE.test(name))
    .sort();

  for (const fileName of files) {
    const match = MIGRATION_FILE.exec(fileName);
    if (!match) continue;
    const version = Number(match[1]);
    const name = match[2] ?? fileName;
    const sql = readFileSync(join(dir, fileName), 'utf8');
    const checksum = Checksum(sql);

    const existing = db
      .prepare('SELECT checksum FROM schema_migrations WHERE module = ? AND version = ?')
      .get(code, version) as { checksum: string } | undefined;
    if (existing) {
      if (existing.checksum !== checksum) {
        throw new Error(`migration ${code}/${fileName} was modified after being applied (checksum mismatch)`);
      }
      result.skipped += 1;
      continue;
    }

    const apply = db.transaction(() => {
      db.exec(sql);
      db.prepare(
        'INSERT INTO schema_migrations (module, version, name, applied_at, checksum) VALUES (?, ?, ?, ?, ?)',
      ).run(code, version, name, new Date().toISOString(), checksum);
    });
    apply();
    result.applied.push(fileName);
  }
  return result;
}

/**
 * Runs all module migrations in dependency order. Each module runs in its own transaction(s);
 * a failure marks only that module as failed and the others continue (fault isolation, ADR-004).
 * The caller decides what to do about failed modules (core failure is fatal).
 */
export function RunMigrations(db: Db, migrationsRoot: string): MigrationReport {
  db.exec(SCHEMA_MIGRATIONS_DDL);
  const results: MigrationResult[] = [];
  for (const code of MIGRATION_ORDER) {
    try {
      results.push(ApplyModule(db, migrationsRoot, code));
    } catch (error) {
      results.push({
        module: code,
        status: 'failed',
        applied: [],
        skipped: 0,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  const failedModules = results.filter((r) => r.status === 'failed').map((r) => r.module);
  const coreOk = !failedModules.some((code) => CORE_MIGRATION_MODULES.includes(code));
  return { results, coreOk, failedModules };
}
