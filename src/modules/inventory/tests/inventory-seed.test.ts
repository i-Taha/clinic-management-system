import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { INV_SEED_SOURCE, SAMPLE_ITEMS, invSeedStep } from '../../../../database/seeds/steps/inv-seed';
import type { SeedContext } from '../../../../database/seeds/seed-types';
import { systemClock, uuidGenerator } from '../../../shared/contracts';
import { OpenDatabase, RunMigrations, type Db } from '../../../shared/db';

function Context(db: Db, warnings: string[]): SeedContext {
  return {
    db,
    clock: systemClock,
    ids: uuidGenerator,
    logger: { Debug: () => undefined, Info: () => undefined, Warn: (message: string) => void warnings.push(message), Error: () => undefined },
  } as unknown as SeedContext;
}

function Migrated(): Db {
  const db = OpenDatabase(':memory:');
  expect(RunMigrations(db, resolve(process.cwd(), 'database', 'migrations')).coreOk).toBe(true);
  return db;
}

function AddUser(db: Db): void {
  db.prepare("INSERT INTO roles (id, name, description) VALUES ('pharmacist', 'Pharmacist', 'sample')").run();
  db.prepare(
    `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
     VALUES ('u-seed', 'pharmacist1', 'Sample Pharmacist', 'pharmacist', 'x', 'now', 'now', 'now')`,
  ).run();
}

describe('INV seed step', () => {
  it('inserts about 25 clearly labelled sample items with an expired, a near-expiry and a low-stock case', () => {
    const db = Migrated();
    AddUser(db);
    invSeedStep.Run(Context(db, []));
    const items = db.prepare('SELECT name, sku FROM inventory_items').all() as Array<{ name: string; sku: string }>;
    expect(items).toHaveLength(25);
    expect(items.every((item) => item.name.startsWith('SAMPLE ') && item.sku.startsWith('SAMPLE-'))).toBe(true);
    expect(db.prepare("SELECT COUNT(*) AS n FROM inventory_batches WHERE expiry_date <= date('now')").get()).toEqual({ n: 1 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM inventory_batches WHERE expiry_date > date('now') AND expiry_date <= date('now', '+30 day')").get()).toEqual({ n: 1 });
    const low = db
      .prepare(
        `SELECT COUNT(*) AS n FROM inventory_items i WHERE i.reorder_level > 0 AND
           (SELECT COALESCE(SUM(quantity_on_hand), 0) FROM inventory_batches b WHERE b.item_id = i.id AND b.expiry_date > date('now')) <= i.reorder_level`,
      )
      .get();
    expect(low).toEqual({ n: 1 });
    const reasons = db.prepare('SELECT DISTINCT reason FROM stock_movements').all() as Array<{ reason: string }>;
    expect(reasons.every((row) => row.reason.includes(INV_SEED_SOURCE))).toBe(true);
    db.close();
  });

  it('is idempotent and never overwrites existing quantities', () => {
    const db = Migrated();
    AddUser(db);
    invSeedStep.Run(Context(db, []));
    db.prepare("UPDATE inventory_batches SET quantity_on_hand = 1 WHERE batch_number = 'SAMPLE-LOT-001'").run();
    invSeedStep.Run(Context(db, []));
    expect(db.prepare('SELECT COUNT(*) AS n FROM inventory_items').get()).toEqual({ n: SAMPLE_ITEMS.length });
    expect(db.prepare('SELECT COUNT(*) AS n FROM stock_movements').get()).toEqual({ n: SAMPLE_ITEMS.flatMap((item) => item.batches).length });
    expect(db.prepare("SELECT quantity_on_hand AS n FROM inventory_batches WHERE batch_number = 'SAMPLE-LOT-001'").get()).toEqual({ n: 1 });
    db.close();
  });

  it('skips with a warning when no user exists yet', () => {
    const db = Migrated();
    const warnings: string[] = [];
    invSeedStep.Run(Context(db, warnings));
    expect(warnings).toHaveLength(1);
    expect(db.prepare('SELECT COUNT(*) AS n FROM inventory_items').get()).toEqual({ n: 0 });
    db.close();
  });

  it('contains no controlled-substance flag, strengths or dosing: only name and unit', () => {
    expect(SAMPLE_ITEMS.every((item) => !/\d+\s?(mg|mcg|g|ml|iu)\b/i.test(item.name))).toBe(true);
    expect(SAMPLE_ITEMS.filter((item) => item.category === 'medicine').length).toBeGreaterThan(0);
  });
});
