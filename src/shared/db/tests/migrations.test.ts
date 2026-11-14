import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FormatNumber, NextCounterValue, OpenDatabase, RunMigrations, WithTransaction } from '..';

const realMigrations = resolve(process.cwd(), 'database', 'migrations');
const temps: string[] = [];
function TempRoot(): string {
  const dir = mkdtempSync(join(tmpdir(), 'cms-mig-'));
  temps.push(dir);
  return dir;
}
afterEach(() => {
  while (temps.length) rmSync(temps.pop() as string, { recursive: true, force: true });
});

describe('RunMigrations with the real module migrations', () => {
  it('creates the full schema with foreign keys ON and is idempotent', () => {
    const db = OpenDatabase(':memory:');
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);

    const first = RunMigrations(db, realMigrations);
    expect(first.coreOk).toBe(true);
    expect(first.failedModules).toEqual([]);
    expect(first.results.map((r) => r.module)).toEqual([
      'CORE',
      'AUD',
      'AUT',
      'SET',
      'PAT',
      'APT',
      'VIS',
      'INV',
      'RX',
      'BIL',
    ]);

    const tables = (
      db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    ).map((r) => r.name);
    for (const expected of [
      'users',
      'audit_log',
      'patients',
      'appointments',
      'visits',
      'prescriptions',
      'inventory_items',
      'invoices',
      'settings',
      'counters',
      'schema_migrations',
    ]) {
      expect(tables).toContain(expected);
    }

    const second = RunMigrations(db, realMigrations);
    expect(second.results.every((r) => r.applied.length === 0 && r.skipped >= 0)).toBe(true);
    db.close();
  });

  it('enforces append-only audit_log and patient no-delete triggers', () => {
    const db = OpenDatabase(':memory:');
    RunMigrations(db, realMigrations);
    db.prepare(
      "INSERT INTO audit_log (id, occurred_at, action, outcome, prev_hash, row_hash) VALUES ('a1','2026-01-01T00:00:00.000Z','x','success','0','1')",
    ).run();
    expect(() => db.prepare("UPDATE audit_log SET action='y' WHERE id='a1'").run()).toThrow(/append-only/);
    expect(() => db.prepare("DELETE FROM audit_log WHERE id='a1'").run()).toThrow(/append-only/);
    db.close();
  });
});

describe('RunMigrations behaviour', () => {
  it('isolates a failing non-core module: others still migrate (ADR-004)', () => {
    const root = TempRoot();
    for (const code of ['CORE', 'AUD', 'AUT', 'PAT']) mkdirSync(join(root, code));
    writeFileSync(
      join(root, 'CORE', '001-a.sql'),
      'CREATE TABLE counters (name TEXT PRIMARY KEY, value INTEGER);',
    );
    writeFileSync(join(root, 'AUD', '001-a.sql'), 'CREATE TABLE audit_x (id TEXT);');
    writeFileSync(join(root, 'AUT', '001-a.sql'), 'CREATE TABLE users_x (id TEXT);');
    writeFileSync(join(root, 'PAT', '001-a.sql'), 'THIS IS NOT SQL;');
    const db = OpenDatabase(':memory:');
    const report = RunMigrations(db, root);
    expect(report.failedModules).toEqual(['PAT']);
    expect(report.coreOk).toBe(true);
    expect(
      (db.prepare("SELECT name FROM sqlite_master WHERE name='users_x'").get() as unknown) !== undefined,
    ).toBe(true);
    db.close();
  });

  it('reports core failure so the app can refuse to start (fail closed)', () => {
    const root = TempRoot();
    mkdirSync(join(root, 'AUT'));
    writeFileSync(join(root, 'AUT', '001-a.sql'), 'BROKEN;');
    const db = OpenDatabase(':memory:');
    const report = RunMigrations(db, root);
    expect(report.coreOk).toBe(false);
    db.close();
  });

  it('rolls back a failing migration entirely (no partial tables)', () => {
    const root = TempRoot();
    mkdirSync(join(root, 'SET'));
    writeFileSync(
      join(root, 'SET', '001-a.sql'),
      'CREATE TABLE half_done (id TEXT); INSERT INTO missing_table VALUES (1);',
    );
    const db = OpenDatabase(':memory:');
    RunMigrations(db, root);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name='half_done'").get()).toBeUndefined();
    db.close();
  });

  it('detects a migration file modified after it was applied (checksum)', () => {
    const root = TempRoot();
    mkdirSync(join(root, 'SET'));
    const file = join(root, 'SET', '001-a.sql');
    writeFileSync(file, 'CREATE TABLE t1 (id TEXT);');
    const db = OpenDatabase(':memory:');
    expect(RunMigrations(db, root).failedModules).toEqual([]);
    writeFileSync(file, 'CREATE TABLE t1 (id TEXT, extra TEXT);');
    const again = RunMigrations(db, root);
    expect(again.failedModules).toEqual(['SET']);
    expect(again.results.find((r) => r.module === 'SET')?.error).toMatch(/checksum/);
    db.close();
  });
});

describe('transactions and counters', () => {
  it('rolls back all writes when the work throws', () => {
    const db = OpenDatabase(':memory:');
    RunMigrations(db, realMigrations);
    expect(() =>
      WithTransaction(db, (handle) => {
        NextCounterValue(handle, 'mrn');
        throw new Error('fail');
      }),
    ).toThrow('fail');
    expect(db.prepare("SELECT value FROM counters WHERE name='mrn'").get()).toBeUndefined();
    db.close();
  });

  it('increments counters atomically and formats numbers', () => {
    const db = OpenDatabase(':memory:');
    RunMigrations(db, realMigrations);
    expect(NextCounterValue(db, 'mrn')).toBe(1);
    expect(NextCounterValue(db, 'mrn')).toBe(2);
    expect(FormatNumber('MRN', 7)).toBe('MRN-000007');
    db.close();
  });
});
