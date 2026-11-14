import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SeedContext } from '../../../../database/seeds/seed-types';
import { RX_SEED_SOURCE, rxSeedStep } from '../../../../database/seeds/steps/rx-seed';
import { OpenDatabase, RunMigrations } from '../../../shared/db';
import { CreateRxHarness, VISIT_ID } from './helpers/rx-harness';

function Context(h: ReturnType<typeof CreateRxHarness>, warnings: string[]): SeedContext {
  return {
    db: h.db,
    cipher: h.cipher,
    logger: { Debug: () => undefined, Info: () => undefined, Warn: (message: string) => void warnings.push(message), Error: () => undefined },
  } as unknown as SeedContext;
}

describe('RX seed step', () => {
  it('runs at order 70 and creates issued synthetic prescriptions and lab orders for existing visits and items', () => {
    const h = CreateRxHarness();
    expect(rxSeedStep.order).toBe(70);
    rxSeedStep.Run(Context(h, []));
    const rx = h.db.prepare('SELECT status, visit_id AS visitId, issued_at AS issuedAt FROM prescriptions').all();
    expect(rx).toEqual([{ status: 'issued', visitId: VISIT_ID, issuedAt: expect.any(String) }]);
    const line = h.db.prepare('SELECT drug_name AS name, dose, instructions_enc AS enc, item_id AS itemId FROM prescription_lines').get() as {
      name: string;
      dose: string;
      enc: string;
      itemId: string;
    };
    expect(line.dose).toContain('SYNTHETIC SAMPLE');
    expect(line.enc).not.toContain('SYNTHETIC');
    expect(line.itemId).toBeTruthy();
    const labs = h.db.prepare('SELECT status FROM lab_orders ORDER BY id').all();
    expect(labs).toEqual([{ status: 'ordered' }, { status: 'resulted' }]);
    expect(RX_SEED_SOURCE).toContain('not clinical reference');
    h.db.close();
  });

  it('is idempotent', () => {
    const h = CreateRxHarness();
    rxSeedStep.Run(Context(h, []));
    rxSeedStep.Run(Context(h, []));
    expect(h.db.prepare('SELECT COUNT(*) AS n FROM prescriptions').get()).toEqual({ n: 1 });
    expect(h.db.prepare('SELECT COUNT(*) AS n FROM prescription_lines').get()).toEqual({ n: 1 });
    expect(h.db.prepare('SELECT COUNT(*) AS n FROM lab_orders').get()).toEqual({ n: 2 });
    expect(h.db.prepare('SELECT COUNT(*) AS n FROM lab_results').get()).toEqual({ n: 1 });
    h.db.close();
  });

  it('skips with a warning when no visits or items exist', () => {
    const db = OpenDatabase(':memory:');
    RunMigrations(db, resolve(process.cwd(), 'database', 'migrations'));
    const warnings: string[] = [];
    const h = { db, cipher: CreateRxHarness().cipher } as unknown as ReturnType<typeof CreateRxHarness>;
    rxSeedStep.Run(Context(h, warnings));
    expect(warnings[0]).toContain('skipped');
    expect(db.prepare('SELECT COUNT(*) AS n FROM prescriptions').get()).toEqual({ n: 0 });
    db.close();
  });
});
