import type { Db } from '../../../shared/db';
import type { VitalsInput, VitalsRow } from '../types/visit-types';

const COLUMNS = `id, visit_id AS visitId, recorded_at AS recordedAt, recorded_by AS recordedBy,
  systolic_mmhg AS systolicMmhg, diastolic_mmhg AS diastolicMmhg, heart_rate_bpm AS heartRateBpm,
  temperature_c_x10 AS temperatureCx10, respiratory_rate AS respiratoryRate, spo2_pct AS spo2Pct,
  weight_g AS weightG, height_mm AS heightMm`;

/** Vitals are numeric measurements (not free text); the table has no encrypted columns. */
export class VitalsRepository {
  constructor(private readonly db: Db) {}

  Insert(id: string, visitId: string, input: VitalsInput, actorId: string, nowIso: string): void {
    this.db
      .prepare(
        `INSERT INTO visit_vitals (id, visit_id, recorded_at, recorded_by, systolic_mmhg, diastolic_mmhg, heart_rate_bpm,
                                   temperature_c_x10, respiratory_rate, spo2_pct, weight_g, height_mm)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        visitId,
        nowIso,
        actorId,
        input.systolicMmhg,
        input.diastolicMmhg,
        input.heartRateBpm,
        input.temperatureCx10,
        input.respiratoryRate,
        input.spo2Pct,
        input.weightG,
        input.heightMm,
      );
  }

  FindById(id: string): VitalsRow | null {
    return (this.db.prepare(`SELECT ${COLUMNS} FROM visit_vitals WHERE id = ?`).get(id) as VitalsRow | undefined) ?? null;
  }

  ListForVisit(visitId: string): VitalsRow[] {
    return this.db
      .prepare(`SELECT ${COLUMNS} FROM visit_vitals WHERE visit_id = ? ORDER BY recorded_at, rowid`)
      .all(visitId) as VitalsRow[];
  }
}
