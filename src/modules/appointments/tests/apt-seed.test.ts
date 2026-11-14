import { describe, expect, it } from 'vitest';
import { aptSeedStep } from '../../../../database/seeds/steps/apt-seed';
import { patSeedStep } from '../../../../database/seeds/steps/pat-seed';
import type { SeedContext } from '../../../../database/seeds/seed-types';
import { CreateSyntheticGenerator, DEFAULT_SYNTHETIC_CONFIG } from '../../../../database/seeds/synthetic-data';
import { CreateFixedClock } from '../../../shared/contracts';
import { CreateAptKit, type AptKit } from './helpers/apt-test-kit';

function SeedContextFor(kit: AptKit, clock = kit.clock): SeedContext {
  return {
    config: kit.ctx.config,
    db: kit.db,
    logger: kit.ctx.logger,
    clock,
    ids: kit.ctx.ids,
    cipher: kit.cipher,
    blindIndex: kit.ctx.crypto.blindIndex,
    passwordHasher: kit.ctx.crypto.passwordHasher,
    synthetic: CreateSyntheticGenerator(DEFAULT_SYNTHETIC_CONFIG.seed),
    syntheticConfig: DEFAULT_SYNTHETIC_CONFIG,
  };
}

function Count(kit: AptKit, table: string): number {
  return (kit.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}

describe('apt-seed step', () => {
  it('registers after PAT (order 40) and seeds schedules even when there are no patients (appointments skipped)', () => {
    expect(aptSeedStep.order).toBe(40);
    const kit = CreateAptKit();
    aptSeedStep.Run(SeedContextFor(kit));
    expect(Count(kit, 'doctor_schedules')).toBe(kit.doctorIds.length * 10);
    expect(Count(kit, 'appointments')).toBe(0);
  });

  it('seeds 15 synthetic appointments for seeded patients with encrypted reasons, queue numbers and valid statuses', () => {
    const kit = CreateAptKit();
    patSeedStep.Run(SeedContextFor(kit));
    aptSeedStep.Run(SeedContextFor(kit));
    expect(Count(kit, 'appointments')).toBe(15);
    const rows = kit.db
      .prepare('SELECT id, status, reason_enc AS reasonEnc, queue_number AS queueNumber, start_at AS startAt FROM appointments')
      .all() as Array<{ id: string; status: string; reasonEnc: string; queueNumber: number | null; startAt: string }>;
    for (const row of rows) {
      expect(kit.cipher.Decrypt(row.reasonEnc, `appointments.reason_enc.${row.id}`)).toContain('synthetic');
      expect(new Date(row.startAt).getDay()).not.toBe(0);
      expect(new Date(row.startAt).getDay()).not.toBe(6);
    }
    const statuses = new Set(rows.map((row) => row.status));
    expect([...statuses].sort()).toEqual(['cancelled', 'checked_in', 'completed', 'in_consultation', 'no_show', 'scheduled']);
    expect(rows.filter((row) => row.status === 'checked_in')[0]?.queueNumber).toBeGreaterThan(0);
  });

  it('is idempotent and also works when started on a weekend', () => {
    const kit = CreateAptKit();
    patSeedStep.Run(SeedContextFor(kit));
    aptSeedStep.Run(SeedContextFor(kit));
    aptSeedStep.Run(SeedContextFor(kit));
    expect(Count(kit, 'appointments')).toBe(15);
    expect(Count(kit, 'doctor_schedules')).toBe(kit.doctorIds.length * 10);
    const weekend = CreateAptKit();
    patSeedStep.Run(SeedContextFor(weekend));
    aptSeedStep.Run(SeedContextFor(weekend, CreateFixedClock(new Date(2026, 10, 21, 10, 0).toISOString())));
    expect(Count(weekend, 'appointments')).toBe(15);
  });

  it('seeded schedule rules produce free slots through the service', () => {
    const kit = CreateAptKit();
    aptSeedStep.Run(SeedContextFor(kit));
    const slots = kit.handle.services.schedules.GetSlots(kit.doctorIds[0] as string, '2026-11-17');
    expect(slots.length).toBe(12 + 16);
  });
});
