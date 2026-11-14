import type { FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import type { HistoryEntryDto } from '../types/patient-types';

/**
 * Change history stores WHO changed WHICH FIELD and WHEN (BR-PAT-08). Old/new values are intentionally not stored
 * (old_value_enc/new_value_enc stay NULL) so the history cannot become a second copy of PHI.
 * The free-text reason is encrypted in the `reason` column.
 */
export class HistoryRepository {
  constructor(private readonly cipher: FieldCipher) {}

  Insert(
    db: Db,
    input: {
      id: string;
      patientId: string;
      changedAt: string;
      changedBy: string;
      fieldName: string;
      reason: string | null;
    },
  ): void {
    db.prepare(
      `INSERT INTO patient_change_history (id, patient_id, changed_at, changed_by, field_name, reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      input.id,
      input.patientId,
      input.changedAt,
      input.changedBy,
      input.fieldName,
      this.cipher.EncryptNullable(input.reason, `patient_change_history.reason.${input.id}`),
    );
  }

  ListForPatient(db: Db, patientId: string): HistoryEntryDto[] {
    const rows = db
      .prepare(
        `SELECT id, patient_id AS patientId, changed_at AS changedAt, changed_by AS changedBy,
           field_name AS fieldName, reason FROM patient_change_history
         WHERE patient_id = ? ORDER BY changed_at DESC, rowid DESC`,
      )
      .all(patientId) as HistoryEntryDto[];
    return rows.map((row) => ({
      ...row,
      reason: this.cipher.DecryptNullable(row.reason, `patient_change_history.reason.${row.id}`),
    }));
  }
}
