import { LoadKeys } from '../../../src/shared/crypto';
import { ICD10_SAMPLE, ICD10_SAMPLE_SOURCE } from '../../../src/modules/visits/data/icd10-sample';
import { DiagnosisRepository } from '../../../src/modules/visits/repository/diagnosis-repository';
import { Icd10Repository } from '../../../src/modules/visits/repository/icd10-repository';
import { NoteRepository } from '../../../src/modules/visits/repository/note-repository';
import { VisitRepository } from '../../../src/modules/visits/repository/visit-repository';
import { VitalsRepository } from '../../../src/modules/visits/repository/vitals-repository';
import { ComputeNoteMac } from '../../../src/modules/visits/service/note-mac';
import type { SeedContext, SeedStep } from '../seed-types';

/** Number of synthetic completed visits (fewer when fewer patients or no doctors exist). */
const VIS_SEED_COUNT = 6;
const MS_PER_DAY = 86_400_000;
const SYNTHETIC_TEXT = 'SYNTHETIC SAMPLE text for demonstration only - not clinical data';

/** Deterministic ids so that re-running the seed never duplicates rows. */
function SeedId(kind: string, index: number): string {
  return `5eed0000-0000-4000-8000-${kind}${String(index).padStart(12 - kind.length, '0')}`;
}

function NoteMacKeyOrNull(ctx: SeedContext): Buffer | null {
  try {
    return LoadKeys(ctx.config.keysDir, { createIfMissing: false, skipPermissionHardening: true }).noteMacKey;
  } catch {
    return null;
  }
}

interface Doctor {
  staffId: string;
  userId: string;
}

function SeedIcd10(ctx: SeedContext): void {
  const icd10 = new Icd10Repository(ctx.db);
  for (const entry of ICD10_SAMPLE) {
    if (!icd10.FindAny(entry.code)) icd10.Upsert({ ...entry, source: ICD10_SAMPLE_SOURCE });
  }
}

function SeedVisit(ctx: SeedContext, index: number, patientId: string, doctor: Doctor, macKey: Buffer | null): void {
  const visitId = SeedId('0a', index);
  const visits = new VisitRepository(ctx.db, ctx.cipher);
  if (visits.FindById(visitId)) return;
  const started = new Date(ctx.clock.Now().getTime() - (index + 2) * 7 * MS_PER_DAY);
  const startedAt = started.toISOString();
  const endedAt = new Date(started.getTime() + 30 * 60_000).toISOString();
  visits.Insert({ id: visitId, appointmentId: null, patientId, doctorId: doctor.staffId, startedAt, actorId: doctor.userId });
  visits.UpdateContent(
    visitId,
    { chiefComplaint: SYNTHETIC_TEXT, history: SYNTHETIC_TEXT, examination: SYNTHETIC_TEXT, plan: SYNTHETIC_TEXT },
    doctor.userId,
    startedAt,
  );
  visits.Complete(visitId, doctor.userId, endedAt);

  // Synthetic measurements (round numbers), not clinical reference values.
  new VitalsRepository(ctx.db).Insert(
    SeedId('0b', index),
    visitId,
    {
      systolicMmhg: 110 + index * 2,
      diastolicMmhg: 70 + index,
      heartRateBpm: 70 + index,
      temperatureCx10: 365 + index,
      respiratoryRate: 16,
      spo2Pct: 98,
      weightG: 60_000 + index * 1_000,
      heightMm: 1_650 + index * 10,
    },
    doctor.userId,
    startedAt,
  );
  const sample = ICD10_SAMPLE.filter((entry) => entry.code.startsWith('SAMPLE-'))[index % 7];
  new DiagnosisRepository(ctx.db, ctx.cipher).Insert({
    id: SeedId('0c', index),
    visitId,
    icd10Code: sample?.code ?? 'SAMPLE-001',
    isPrimary: true,
    comment: undefined,
    createdBy: doctor.userId,
    createdAt: startedAt,
  });
  const notes = new NoteRepository(ctx.db, ctx.cipher);
  const noteId = SeedId('0d', index);
  notes.Insert({ id: noteId, visitId, noteType: 'soap', body: `${SYNTHETIC_TEXT} (note ${index + 1})`, createdBy: doctor.userId, nowIso: startedAt });
  if (macKey) notes.Sign(noteId, doctor.userId, ComputeNoteMac(macKey, `${SYNTHETIC_TEXT} (note ${index + 1})`), endedAt);
}

/**
 * Seed step for VIS (order 50): the tiny SYNTHETIC SAMPLE ICD-10 list (CQ-021 open: not an official list) and a few
 * completed visits with vitals, a diagnosis and a note for seeded patients and doctors. Skips visits with a warning when
 * patients or doctors do not exist yet. Idempotent (deterministic ids). No real clinical data (G-01, G-12).
 */
export const visSeedStep: SeedStep = {
  name: 'vis-seed',
  order: 50,
  Run(ctx) {
    SeedIcd10(ctx);
    const doctors = ctx.db
      .prepare("SELECT sp.id AS staffId, sp.user_id AS userId FROM staff_profiles sp JOIN users u ON u.id = sp.user_id WHERE sp.is_doctor = 1 AND u.role_id <> 'showcase' ORDER BY sp.id")
      .all() as Doctor[];
    const patients = ctx.db.prepare('SELECT id FROM patients ORDER BY id LIMIT ?').all(VIS_SEED_COUNT) as Array<{ id: string }>;
    if (doctors.length === 0 || patients.length === 0) {
      ctx.logger.Warn('vis-seed: no doctors or patients yet, synthetic visits skipped (run the AUT and PAT seeds first)');
      return;
    }
    const macKey = NoteMacKeyOrNull(ctx);
    if (!macKey) ctx.logger.Warn('vis-seed: note MAC key unavailable, seeded notes stay drafts');
    ctx.db.transaction(() => {
      patients.forEach((patient, index) => SeedVisit(ctx, index, patient.id, doctors[index % doctors.length] as Doctor, macKey));
    })();
    ctx.logger.Info('vis-seed done', { visits: patients.length, icd10Source: ICD10_SAMPLE_SOURCE });
  },
};
