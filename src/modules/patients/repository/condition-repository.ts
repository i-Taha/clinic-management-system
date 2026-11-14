import type { FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import type { ClinicalStatus, ConditionDto } from '../types/clinical-types';

const COLUMNS = `id, patient_id AS patientId, condition_enc AS conditionEnc, onset_year AS onsetYear, status,
  recorded_by AS recordedBy, created_at AS createdAt, updated_at AS updatedAt`;

interface ConditionRow {
  id: string;
  patientId: string;
  conditionEnc: string;
  onsetYear: number | null;
  status: ClinicalStatus;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export class ConditionRepository {
  constructor(private readonly cipher: FieldCipher) {}

  Insert(
    db: Db,
    input: {
      id: string;
      patientId: string;
      condition: string;
      onsetYear: number | null;
      recordedBy: string;
      now: string;
    },
  ): void {
    db.prepare(
      `INSERT INTO patient_conditions (id, patient_id, condition_enc, onset_year, status, recorded_by, created_at,
        updated_at) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(
      input.id,
      input.patientId,
      this.cipher.Encrypt(input.condition, `patient_conditions.condition_enc.${input.id}`),
      input.onsetYear,
      input.recordedBy,
      input.now,
      input.now,
    );
  }

  FindById(db: Db, patientId: string, id: string): ConditionDto | undefined {
    const row = db
      .prepare(`SELECT ${COLUMNS} FROM patient_conditions WHERE id = ? AND patient_id = ?`)
      .get(id, patientId) as ConditionRow | undefined;
    return row ? this.ToDto(row) : undefined;
  }

  ListForPatient(db: Db, patientId: string): ConditionDto[] {
    const rows = db
      .prepare(`SELECT ${COLUMNS} FROM patient_conditions WHERE patient_id = ? ORDER BY created_at, id`)
      .all(patientId) as ConditionRow[];
    return rows.map((row) => this.ToDto(row));
  }

  Update(
    db: Db,
    input: {
      id: string;
      status?: ClinicalStatus;
      onsetYear?: number | null;
      condition?: string;
      now: string;
    },
  ): void {
    const sets: string[] = [];
    const values: Array<string | number | null> = [];
    if (input.status !== undefined) {
      sets.push('status = ?');
      values.push(input.status);
    }
    if (input.onsetYear !== undefined) {
      sets.push('onset_year = ?');
      values.push(input.onsetYear);
    }
    if (input.condition !== undefined) {
      sets.push('condition_enc = ?');
      values.push(this.cipher.Encrypt(input.condition, `patient_conditions.condition_enc.${input.id}`));
    }
    sets.push('updated_at = ?');
    values.push(input.now, input.id);
    db.prepare(`UPDATE patient_conditions SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  }

  private ToDto(row: ConditionRow): ConditionDto {
    return {
      id: row.id,
      patientId: row.patientId,
      condition: this.cipher.Decrypt(row.conditionEnc, `patient_conditions.condition_enc.${row.id}`),
      onsetYear: row.onsetYear,
      status: row.status,
      recordedBy: row.recordedBy,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
