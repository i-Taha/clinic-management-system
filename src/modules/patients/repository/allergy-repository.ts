import type { FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import {
  NO_KNOWN_ALLERGIES_MARKER,
  type AllergyDto,
  type ClinicalStatus,
  type Severity,
} from '../types/clinical-types';

const COLUMNS = `id, patient_id AS patientId, allergen_enc AS allergenEnc, reaction_enc AS reactionEnc, severity,
  status, recorded_by AS recordedBy, created_at AS createdAt, updated_at AS updatedAt`;

interface AllergyRow {
  id: string;
  patientId: string;
  allergenEnc: string;
  reactionEnc: string | null;
  severity: Severity;
  status: ClinicalStatus;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewAllergy {
  id: string;
  patientId: string;
  allergen: string;
  reaction: string | null;
  severity: Severity;
  recordedBy: string;
  now: string;
}

export class AllergyRepository {
  constructor(private readonly cipher: FieldCipher) {}

  Insert(db: Db, input: NewAllergy): void {
    db.prepare(
      `INSERT INTO patient_allergies (id, patient_id, allergen_enc, reaction_enc, severity, status, recorded_by,
        created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(
      input.id,
      input.patientId,
      this.cipher.Encrypt(input.allergen, `patient_allergies.allergen_enc.${input.id}`),
      this.cipher.EncryptNullable(input.reaction, `patient_allergies.reaction_enc.${input.id}`),
      input.severity,
      input.recordedBy,
      input.now,
      input.now,
    );
  }

  FindById(db: Db, patientId: string, id: string): AllergyDto | undefined {
    const row = db
      .prepare(`SELECT ${COLUMNS} FROM patient_allergies WHERE id = ? AND patient_id = ?`)
      .get(id, patientId) as AllergyRow | undefined;
    return row ? this.ToDto(row) : undefined;
  }

  ListForPatient(db: Db, patientId: string, status?: ClinicalStatus): AllergyDto[] {
    const filter = status ? ' AND status = ?' : '';
    const args = status ? [patientId, status] : [patientId];
    const rows = db
      .prepare(
        `SELECT ${COLUMNS} FROM patient_allergies WHERE patient_id = ?${filter} ORDER BY created_at, id`,
      )
      .all(...args) as AllergyRow[];
    return rows.map((row) => this.ToDto(row));
  }

  Update(
    db: Db,
    input: {
      id: string;
      status?: ClinicalStatus;
      reaction?: string | null;
      severity?: Severity;
      now: string;
    },
  ): void {
    const sets: string[] = [];
    const values: Array<string | null> = [];
    if (input.status !== undefined) {
      sets.push('status = ?');
      values.push(input.status);
    }
    if (input.reaction !== undefined) {
      sets.push('reaction_enc = ?');
      values.push(this.cipher.EncryptNullable(input.reaction, `patient_allergies.reaction_enc.${input.id}`));
    }
    if (input.severity !== undefined) {
      sets.push('severity = ?');
      values.push(input.severity);
    }
    sets.push('updated_at = ?');
    values.push(input.now, input.id);
    db.prepare(`UPDATE patient_allergies SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  }

  private ToDto(row: AllergyRow): AllergyDto {
    const allergen = this.cipher.Decrypt(row.allergenEnc, `patient_allergies.allergen_enc.${row.id}`);
    return {
      id: row.id,
      patientId: row.patientId,
      allergen,
      reaction: this.cipher.DecryptNullable(row.reactionEnc, `patient_allergies.reaction_enc.${row.id}`),
      severity: row.severity,
      status: row.status,
      isNoKnownAllergies: allergen === NO_KNOWN_ALLERGIES_MARKER,
      recordedBy: row.recordedBy,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
