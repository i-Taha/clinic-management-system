import type { SeedStep } from '../seed-types';

/**
 * Demo clinic profile (fictional, 555-01xx phone). Only profile values are seeded: tax stays 0 (CQ-019 open),
 * retention and every other setting use the module defaults. INSERT OR IGNORE keeps the step idempotent and
 * never overwrites values an Admin has already changed.
 */
const DEMO_SETTINGS: ReadonlyArray<{ key: string; value: string; description: string }> = [
  {
    key: 'clinic.name',
    value: 'Springfield Family Clinic (Demo)',
    description: 'Clinic name shown on printouts',
  },
  { key: 'clinic.phone', value: '555-0100', description: 'Clinic phone number' },
  { key: 'clinic.address', value: '1 Demo Plaza, Springfield', description: 'Clinic postal address' },
];

export const setSeedStep: SeedStep = {
  name: 'set-seed',
  order: 20,
  Run(ctx) {
    const insert = ctx.db.prepare(
      `INSERT OR IGNORE INTO settings (key, value, value_type, description, updated_by, updated_at)
       VALUES (?, ?, 'string', ?, NULL, ?)`,
    );
    const now = ctx.clock.NowIso();
    ctx.db.transaction(() => {
      for (const setting of DEMO_SETTINGS) insert.run(setting.key, setting.value, setting.description, now);
    })();
  },
};
