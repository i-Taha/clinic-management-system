import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BIL_SEED_SOURCE, SAMPLE_SERVICES, bilSeedStep } from '../../../../database/seeds/steps/bil-seed';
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

/** Minimal rows for the foreign keys; foreign keys are switched off only to avoid building full PAT/VIS fixtures. */
function AddUserAndVisits(db: Db, count: number): void {
  db.pragma('foreign_keys = OFF');
  db.prepare("INSERT INTO roles (id, name, description) VALUES ('billing', 'BillingClerk', 'sample')").run();
  db.prepare(
    `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
     VALUES ('u-seed', 'billing1', 'Sample Clerk', 'billing', 'x', 'now', 'now', 'now')`,
  ).run();
  for (let index = 1; index <= count; index += 1) {
    db.prepare(
      `INSERT INTO visits (id, patient_id, doctor_id, status, started_at, created_by, created_at, updated_by, updated_at)
       VALUES (?, ?, 'doc', 'completed', ?, 'u-seed', 'now', 'u-seed', 'now')`,
    ).run(`visit-${index}`, `patient-${index}`, `2026-01-0${index}T09:00:00.000Z`);
  }
}

describe('BIL seed step', () => {
  it('inserts about 10 clearly labelled SAMPLE services with placeholder prices', () => {
    const db = Migrated();
    const warnings: string[] = [];
    bilSeedStep.Run(Context(db, warnings));
    const rows = db.prepare('SELECT code, name, price_cents AS price FROM services').all() as Array<{ code: string; name: string; price: number }>;
    expect(rows).toHaveLength(SAMPLE_SERVICES.length);
    expect(rows.length).toBeGreaterThanOrEqual(10);
    expect(rows.every((row) => row.name.startsWith('SAMPLE ') && Number.isInteger(row.price) && row.price >= 0)).toBe(true);
    expect(BIL_SEED_SOURCE).toContain('placeholder');
    expect(warnings).toHaveLength(1);
    db.close();
  });

  it('without completed visits it skips invoices with a warning and does not fail', () => {
    const db = Migrated();
    const warnings: string[] = [];
    bilSeedStep.Run(Context(db, warnings));
    expect(db.prepare('SELECT COUNT(*) AS n FROM invoices').get()).toEqual({ n: 0 });
    expect(warnings.join(' ')).toContain('sample invoices skipped');
    db.close();
  });

  it('with completed visits it seeds a partially paid and a draft invoice, and is idempotent', () => {
    const db = Migrated();
    AddUserAndVisits(db, 3);
    bilSeedStep.Run(Context(db, []));
    const invoices = db.prepare('SELECT status, total_cents AS total, paid_cents AS paid, invoice_number AS number FROM invoices ORDER BY invoice_number').all();
    expect(invoices).toEqual([
      { status: 'partially_paid', total: 6500, paid: 3250, number: 'INV-000001' },
      { status: 'draft', total: 5000, paid: 0, number: 'INV-000002' },
    ]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM payments').get()).toEqual({ n: 1 });
    bilSeedStep.Run(Context(db, []));
    expect(db.prepare('SELECT COUNT(*) AS n FROM invoices').get()).toEqual({ n: 2 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM services').get()).toEqual({ n: SAMPLE_SERVICES.length });
    db.close();
  });
});
