import { FormatNumber, NextCounterValue, WithTransaction } from '../../../src/shared/db';
import { AllergyRepository } from '../../../src/modules/patients/repository/allergy-repository';
import { ConsentRepository } from '../../../src/modules/patients/repository/consent-repository';
import { PatientRepository } from '../../../src/modules/patients/repository/patient-repository';
import { NO_KNOWN_ALLERGIES_MARKER } from '../../../src/modules/patients/types/clinical-types';
import type { PatientFields } from '../../../src/modules/patients/types/patient-types';
import type { SeedContext, SeedStep } from '../seed-types';
import type { SyntheticPerson } from '../synthetic-data';

/** Number of demo patients (capped by the configured synthetic patient count). */
const PAT_SEED_COUNT = 30;
const SAMPLE_NOTICE_VERSION = 'SAMPLE-NOTICE-v0';

function PickSeedUser(ctx: SeedContext): string | null {
  const row =
    (ctx.db.prepare("SELECT id FROM users WHERE role_id = 'receptionist' ORDER BY username LIMIT 1").get() as
      { id: string } | undefined) ??
    (ctx.db.prepare('SELECT id FROM users ORDER BY username LIMIT 1').get() as { id: string } | undefined);
  return row?.id ?? null;
}

/** 555-01xx is the reserved fictional range; a fictional 202 area code makes it a valid 10-digit number. */
function ToFields(person: SyntheticPerson): PatientFields {
  return {
    firstName: person.firstName,
    lastName: person.lastName,
    birthDate: person.birthDate,
    sex: person.sex,
    phone: `202-${person.phone}`,
    email: person.email,
    address: null,
    city: null,
    state: null,
    postalCode: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    bloodGroup: null,
    notes: null,
  };
}

/**
 * Seed step for PAT: ~30 fictional patients (idempotent per name + birth date). Clinical sample rows are clearly
 * labelled placeholders: no real drug-allergy or diagnosis data is invented (G-12, G-01).
 */
export const patSeedStep: SeedStep = {
  name: 'pat-seed',
  order: 30,
  Run(ctx) {
    const actorId = PickSeedUser(ctx);
    if (!actorId) {
      ctx.logger.Warn('pat-seed skipped: no users exist yet (run the AUT seed first)');
      return;
    }
    const patients = new PatientRepository(ctx.cipher, ctx.blindIndex);
    const allergies = new AllergyRepository(ctx.cipher);
    const consents = new ConsentRepository();
    const count = Math.min(PAT_SEED_COUNT, ctx.syntheticConfig.patientCount);
    const now = ctx.clock.NowIso();
    let created = 0;

    WithTransaction(ctx.db, (db) => {
      for (let index = 1; index <= count; index += 1) {
        const fields = ToFields(ctx.synthetic.Person(index));
        if (patients.ExistsByIdentity(db, fields)) continue;
        const id = ctx.ids.NewId();
        const mrn = FormatNumber('MRN', NextCounterValue(db, 'mrn'));
        patients.Insert(db, { id, mrn, fields, actorId, now });
        created += 1;
        if (index % 5 !== 0) {
          consents.Insert(db, {
            id: ctx.ids.NewId(),
            patientId: id,
            consentType: 'privacy_notice',
            documentVersion: SAMPLE_NOTICE_VERSION,
            method: 'in_person',
            recordedBy: actorId,
            now,
          });
        }
        if (index % 6 === 0) {
          allergies.Insert(db, {
            id: ctx.ids.NewId(),
            patientId: id,
            allergen: 'Sample allergen (synthetic placeholder)',
            reaction: 'Sample reaction (synthetic placeholder)',
            severity: 'unknown',
            recordedBy: actorId,
            now,
          });
        } else if (index % 6 === 1) {
          allergies.Insert(db, {
            id: ctx.ids.NewId(),
            patientId: id,
            allergen: NO_KNOWN_ALLERGIES_MARKER,
            reaction: null,
            severity: 'unknown',
            recordedBy: actorId,
            now,
          });
        }
        if (index === PAT_SEED_COUNT) {
          patients.SetActive(db, {
            id,
            active: false,
            reason: 'Synthetic demo: inactive sample',
            actorId,
            now,
          });
        }
      }
    });
    ctx.logger.Info('pat-seed done', { created, requested: count });
  },
};
