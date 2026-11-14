import { LabRepository } from '../../../src/modules/prescriptions/repository/lab-repository';
import { PrescriptionRepository } from '../../../src/modules/prescriptions/repository/prescription-repository';
import { DEFAULT_LAB_TESTS } from '../../../src/modules/prescriptions/service/rx-settings';
import type { SeedContext, SeedStep } from '../seed-types';

/**
 * Source note (G-12): every clinical-looking field below is a placeholder. Drug names come from the INV synthetic
 * sample catalogue; dose, frequency and result text are the literal words "SYNTHETIC SAMPLE", never real dosing.
 */
export const RX_SEED_SOURCE = 'synthetic sample, not clinical reference';

const RX_SEED_COUNT = 3;
const SAMPLE_TEXT = 'SYNTHETIC SAMPLE - not clinical data';

interface VisitRow {
  id: string;
  patientId: string;
  doctorId: string;
  doctorUserId: string;
  startedAt: string;
}

interface ItemRow {
  id: string;
  name: string;
}

/** Deterministic ids so that re-running the seed never duplicates rows. */
function SeedId(kind: string, index: number): string {
  return `5eed0000-0000-4000-8000-${kind}${String(index).padStart(12 - kind.length, '0')}`;
}

function SeedPrescription(ctx: SeedContext, repo: PrescriptionRepository, visit: VisitRow, item: ItemRow, index: number): void {
  const id = SeedId('0e', index);
  if (repo.FindById(ctx.db, id)) return;
  repo.InsertPrescription(ctx.db, {
    id,
    visitId: visit.id,
    patientId: visit.patientId,
    doctorId: visit.doctorId,
    notes: null,
    createdBy: visit.doctorUserId,
    now: visit.startedAt,
  });
  repo.InsertLine(ctx.db, {
    id: SeedId('0f', index),
    prescriptionId: id,
    lineNo: 1,
    itemId: item.id,
    drugName: item.name,
    strength: null,
    dose: SAMPLE_TEXT,
    frequency: SAMPLE_TEXT,
    durationDays: 5,
    quantity: 10,
    instructions: SAMPLE_TEXT,
  });
  repo.MarkIssued(ctx.db, id, visit.startedAt);
}

function SeedLabOrders(ctx: SeedContext, visit: VisitRow): void {
  const labs = new LabRepository(ctx.cipher);
  const test = DEFAULT_LAB_TESTS[0] as string;
  const base = { visitId: visit.id, patientId: visit.patientId, testName: test, priority: 'routine' as const, notes: null, orderedBy: visit.doctorUserId, orderedAt: visit.startedAt };
  if (!labs.FindOrder(ctx.db, SeedId('1a', 0))) labs.InsertOrder(ctx.db, { ...base, id: SeedId('1a', 0) });
  if (labs.FindOrder(ctx.db, SeedId('1a', 1))) return;
  labs.InsertOrder(ctx.db, { ...base, id: SeedId('1a', 1), testName: DEFAULT_LAB_TESTS[1] as string });
  labs.InsertResult(ctx.db, SeedId('1b', 1), SeedId('1a', 1), {
    resultDocument: JSON.stringify({ value: SAMPLE_TEXT, history: [] }),
    unit: null,
    referenceRange: null,
    abnormalFlag: 'unknown',
    comment: null,
    enteredBy: visit.doctorUserId,
    enteredAt: visit.startedAt,
  });
  labs.SetOrderStatus(ctx.db, SeedId('1a', 1), 'resulted');
}

/**
 * Seed step for RX (order 70): a few ISSUED synthetic prescriptions on seeded visits using seeded INV items, plus two
 * placeholder lab orders (one ordered, one resulted). Skips with a warning when visits or items do not exist yet.
 * Idempotent (deterministic ids). Synthetic data only (G-01, G-12).
 */
export const rxSeedStep: SeedStep = {
  name: 'rx-seed',
  order: 70,
  Run(ctx) {
    const visits = ctx.db
      .prepare(
        `SELECT v.id, v.patient_id AS patientId, v.doctor_id AS doctorId, s.user_id AS doctorUserId, v.started_at AS startedAt
           FROM visits v JOIN staff_profiles s ON s.id = v.doctor_id ORDER BY v.id LIMIT ?`,
      )
      .all(RX_SEED_COUNT) as VisitRow[];
    const items = ctx.db
      .prepare(`SELECT id, name FROM inventory_items WHERE category = 'medicine' AND is_active = 1 ORDER BY sku LIMIT ?`)
      .all(RX_SEED_COUNT) as ItemRow[];
    if (visits.length === 0 || items.length === 0) {
      ctx.logger.Warn('rx-seed: no visits or inventory items yet, synthetic prescriptions skipped (run the PAT, VIS and INV seeds first)');
      return;
    }
    const repo = new PrescriptionRepository(ctx.cipher);
    ctx.db.transaction(() => {
      visits.forEach((visit, index) => SeedPrescription(ctx, repo, visit, items[index % items.length] as ItemRow, index));
      SeedLabOrders(ctx, visits[0] as VisitRow);
    })();
    ctx.logger.Info('rx-seed done', { prescriptions: visits.length, source: RX_SEED_SOURCE });
  },
};
