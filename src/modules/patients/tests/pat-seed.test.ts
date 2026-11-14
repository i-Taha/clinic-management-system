import { describe, expect, it } from 'vitest';
import { patSeedStep } from '../../../../database/seeds/steps/pat-seed';
import {
  CreateSyntheticGenerator,
  DEFAULT_SYNTHETIC_CONFIG,
} from '../../../../database/seeds/synthetic-data';
import type { SeedContext } from '../../../../database/seeds/seed-types';
import { CreateTestKit } from './helpers/test-kit';

function SeedContextFor(kit: ReturnType<typeof CreateTestKit>, patientCount = 60): SeedContext {
  const syntheticConfig = { ...DEFAULT_SYNTHETIC_CONFIG, patientCount };
  return {
    config: kit.ctx.config,
    db: kit.db,
    logger: kit.ctx.logger,
    clock: kit.clock,
    ids: kit.ctx.ids,
    cipher: kit.cipher,
    blindIndex: kit.blind,
    passwordHasher: kit.ctx.crypto.passwordHasher,
    synthetic: CreateSyntheticGenerator(syntheticConfig.seed),
    syntheticConfig,
  };
}

describe('pat-seed step', () => {
  it('seeds 30 fictional patients deterministically with encrypted PHI', () => {
    const kit = CreateTestKit();
    patSeedStep.Run(SeedContextFor(kit));
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 30 });
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM patients WHERE is_active = 0').get()).toEqual({ n: 1 });

    const rows = kit.db
      .prepare(
        'SELECT id, mrn, first_name_enc AS firstNameEnc, phone_enc AS phoneEnc, email_enc AS emailEnc FROM patients ORDER BY mrn',
      )
      .all() as Array<{
      id: string;
      mrn: string;
      firstNameEnc: string;
      phoneEnc: string;
      emailEnc: string;
    }>;
    expect(rows[0]?.mrn).toBe('MRN-000001');
    expect(rows[29]?.mrn).toBe('MRN-000030');
    for (const row of rows) {
      expect(row.firstNameEnc).toMatch(/^v1\./);
      const phone = kit.cipher.Decrypt(row.phoneEnc, `patients.phone_enc.${row.id}`);
      expect(phone).toMatch(/^202-555-01\d\d$/);
      expect(kit.cipher.Decrypt(row.emailEnc, `patients.email_enc.${row.id}`)).toMatch(/@example\.com$/);
    }
  });

  it('is idempotent and produces the same people for the same seed', () => {
    const first = CreateTestKit();
    patSeedStep.Run(SeedContextFor(first));
    patSeedStep.Run(SeedContextFor(first));
    expect(first.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 30 });
    expect(first.db.prepare('SELECT COUNT(*) AS n FROM patient_consents').get()).toEqual({ n: 24 });

    const names = (kit: typeof first): string[] =>
      (
        kit.db
          .prepare(
            'SELECT id, first_name_enc AS firstNameEnc, last_name_enc AS lastNameEnc FROM patients ORDER BY mrn',
          )
          .all() as Array<{
          id: string;
          firstNameEnc: string;
          lastNameEnc: string;
        }>
      ).map(
        (row) =>
          `${kit.cipher.Decrypt(row.firstNameEnc, `patients.first_name_enc.${row.id}`)} ${kit.cipher.Decrypt(row.lastNameEnc, `patients.last_name_enc.${row.id}`)}`,
      );
    const second = CreateTestKit();
    patSeedStep.Run(SeedContextFor(second));
    expect(names(second)).toEqual(names(first));
  });

  it('labels sample clinical rows as placeholders (no invented clinical data)', () => {
    const kit = CreateTestKit();
    patSeedStep.Run(SeedContextFor(kit));
    const rows = kit.db
      .prepare('SELECT id, allergen_enc AS allergenEnc FROM patient_allergies')
      .all() as Array<{
      id: string;
      allergenEnc: string;
    }>;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const allergen = kit.cipher.Decrypt(row.allergenEnc, `patient_allergies.allergen_enc.${row.id}`);
      expect(allergen).toMatch(/^(NO_KNOWN_ALLERGIES|Sample allergen \(synthetic placeholder\))$/);
    }
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM patient_conditions').get()).toEqual({ n: 0 });
  });

  it('respects a smaller configured patient count and skips cleanly when no users exist', () => {
    const small = CreateTestKit();
    patSeedStep.Run(SeedContextFor(small, 5));
    expect(small.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 5 });

    const empty = CreateTestKit();
    empty.db.pragma('foreign_keys = OFF');
    empty.db.prepare('DELETE FROM users').run();
    empty.db.pragma('foreign_keys = ON');
    patSeedStep.Run(SeedContextFor(empty));
    expect(empty.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 0 });
  });
});
