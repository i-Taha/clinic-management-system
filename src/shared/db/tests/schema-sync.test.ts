import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OpenDatabase, RunMigrations, type Db } from '..';

const root = process.cwd();

interface ColumnInfo {
  name: string;
  type: string;
  notnull: number;
  pk: number;
}

function Describe(db: Db): {
  tables: string[];
  columns: Record<string, string[]>;
  indexes: string[];
  triggers: string[];
} {
  const names = (type: string): string[] =>
    (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite_%' ORDER BY name")
        .all(type) as Array<{ name: string }>
    ).map((r) => r.name);
  const tables = names('table');
  const columns: Record<string, string[]> = {};
  for (const table of tables) {
    columns[table] = (db.pragma(`table_info(${table})`) as ColumnInfo[]).map(
      (c) => `${c.name}:${c.type}:${c.notnull}:${c.pk}`,
    );
  }
  return {
    tables,
    columns,
    indexes: names('index').filter((n) => !n.startsWith('sqlite_autoindex')),
    triggers: names('trigger'),
  };
}

/** Guards the rule "ERD, data model, SQL schema and the real database stay synchronized" (constitution 4.6). */
describe('schema sync: specs/database-schema.sql vs module migrations', () => {
  it('produces identical tables, columns, indexes and triggers', () => {
    const reference = OpenDatabase(':memory:');
    reference.exec(readFileSync(resolve(root, 'specs', 'database-schema.sql'), 'utf8'));
    const migrated = OpenDatabase(':memory:');
    expect(RunMigrations(migrated, resolve(root, 'database', 'migrations')).failedModules).toEqual([]);

    const a = Describe(reference);
    const b = Describe(migrated);
    expect(b.tables).toEqual(a.tables);
    expect(b.columns).toEqual(a.columns);
    expect(b.indexes).toEqual(a.indexes);
    expect(b.triggers).toEqual(a.triggers);
    reference.close();
    migrated.close();
  });

  it('keeps every table of the schema present in the Mermaid ERD', () => {
    const erd = readFileSync(resolve(root, 'specs', 'erd.mmd'), 'utf8');
    const db = OpenDatabase(':memory:');
    RunMigrations(db, resolve(root, 'database', 'migrations'));
    const missing = Describe(db).tables.filter(
      (t) => t !== 'schema_migrations' && t !== 'counters' && !erd.includes(t),
    );
    expect(missing).toEqual([]);
    db.close();
  });
});
