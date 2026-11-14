import type { FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import type { LineRow, PrescriptionRow, PrescriptionStatus } from '../types/rx-types';

const RX_COLUMNS = `id, visit_id AS visitId, patient_id AS patientId, doctor_id AS doctorId, status,
  issued_at AS issuedAt, notes_enc AS notesEnc, allergy_override_reason_enc AS overrideReasonEnc,
  cancel_reason AS cancelReason, created_by AS createdBy, created_at AS createdAt, updated_at AS updatedAt`;

const LINE_COLUMNS = `id, prescription_id AS prescriptionId, line_no AS lineNo, item_id AS itemId,
  drug_name AS drugName, strength, dose, frequency, duration_days AS durationDays, quantity,
  dispensed_quantity AS dispensedQuantity, instructions_enc AS instructionsEnc`;

export interface NewPrescription {
  id: string;
  visitId: string;
  patientId: string;
  doctorId: string;
  notes: string | null;
  createdBy: string;
  now: string;
}

export interface NewLine {
  id: string;
  prescriptionId: string;
  lineNo: number;
  itemId: string | null;
  drugName: string;
  strength: string | null;
  dose: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  instructions: string | null;
}

export interface ListFilter {
  statuses?: PrescriptionStatus[] | undefined;
  patientId?: string | undefined;
  visitId?: string | undefined;
  limit: number;
  offset: number;
}

export interface ActiveLineRow {
  prescriptionId: string;
  itemId: string | null;
  drugName: string;
  issuedAt: string;
  durationDays: number;
}

export type AwaitingLineRow = LineRow & { patientId: string; prescriptionStatus: PrescriptionStatus };

/** SQL access for prescriptions and their lines. `_enc` columns use AAD `table.column.rowId`. */
export class PrescriptionRepository {
  constructor(private readonly cipher: FieldCipher) {}

  InsertPrescription(db: Db, rx: NewPrescription): void {
    db.prepare(
      `INSERT INTO prescriptions (id, visit_id, patient_id, doctor_id, status, notes_enc, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?)`,
    ).run(
      rx.id,
      rx.visitId,
      rx.patientId,
      rx.doctorId,
      this.cipher.EncryptNullable(rx.notes, `prescriptions.notes_enc.${rx.id}`),
      rx.createdBy,
      rx.now,
      rx.now,
    );
  }

  InsertLine(db: Db, line: NewLine): void {
    db.prepare(
      `INSERT INTO prescription_lines (id, prescription_id, line_no, item_id, drug_name, strength, dose, frequency,
                                       duration_days, quantity, instructions_enc)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      line.id,
      line.prescriptionId,
      line.lineNo,
      line.itemId,
      line.drugName,
      line.strength,
      line.dose,
      line.frequency,
      line.durationDays,
      line.quantity,
      this.cipher.EncryptNullable(line.instructions, `prescription_lines.instructions_enc.${line.id}`),
    );
  }

  /** Lines of a DRAFT prescription are replaced wholesale on edit (issued ones are immutable). */
  DeleteLines(db: Db, prescriptionId: string): void {
    db.prepare('DELETE FROM prescription_lines WHERE prescription_id = ?').run(prescriptionId);
  }

  UpdateDraft(db: Db, id: string, notes: string | undefined, now: string): void {
    if (notes === undefined) {
      db.prepare('UPDATE prescriptions SET updated_at = ? WHERE id = ?').run(now, id);
      return;
    }
    db.prepare('UPDATE prescriptions SET notes_enc = ?, updated_at = ? WHERE id = ?').run(
      this.cipher.EncryptNullable(notes === '' ? null : notes, `prescriptions.notes_enc.${id}`),
      now,
      id,
    );
  }

  SetOverrideReason(db: Db, id: string, reason: string, now: string): void {
    db.prepare('UPDATE prescriptions SET allergy_override_reason_enc = ?, updated_at = ? WHERE id = ?').run(
      this.cipher.Encrypt(reason, `prescriptions.allergy_override_reason_enc.${id}`),
      now,
      id,
    );
  }

  MarkIssued(db: Db, id: string, now: string): void {
    db.prepare(`UPDATE prescriptions SET status = 'issued', issued_at = ?, updated_at = ? WHERE id = ?`).run(now, now, id);
  }

  MarkCancelled(db: Db, id: string, reason: string, now: string): void {
    db.prepare(`UPDATE prescriptions SET status = 'cancelled', cancel_reason = ?, updated_at = ? WHERE id = ?`).run(
      reason,
      now,
      id,
    );
  }

  SetStatus(db: Db, id: string, status: PrescriptionStatus, now: string): void {
    db.prepare('UPDATE prescriptions SET status = ?, updated_at = ? WHERE id = ?').run(status, now, id);
  }

  SetDispensed(db: Db, lineId: string, dispensedQuantity: number): void {
    db.prepare('UPDATE prescription_lines SET dispensed_quantity = ? WHERE id = ?').run(dispensedQuantity, lineId);
  }

  FindById(db: Db, id: string): PrescriptionRow | null {
    return (db.prepare(`SELECT ${RX_COLUMNS} FROM prescriptions WHERE id = ?`).get(id) as PrescriptionRow | undefined) ?? null;
  }

  FindLines(db: Db, prescriptionId: string): LineRow[] {
    return db
      .prepare(`SELECT ${LINE_COLUMNS} FROM prescription_lines WHERE prescription_id = ? ORDER BY line_no`)
      .all(prescriptionId) as LineRow[];
  }

  FindLine(db: Db, lineId: string): LineRow | null {
    return (db.prepare(`SELECT ${LINE_COLUMNS} FROM prescription_lines WHERE id = ?`).get(lineId) as LineRow | undefined) ?? null;
  }

  List(db: Db, filter: ListFilter): { rows: Array<PrescriptionRow & { lineCount: number }>; total: number } {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (filter.statuses?.length) {
      where.push(`status IN (${filter.statuses.map(() => '?').join(',')})`);
      params.push(...filter.statuses);
    }
    if (filter.patientId) {
      where.push('patient_id = ?');
      params.push(filter.patientId);
    }
    if (filter.visitId) {
      where.push('visit_id = ?');
      params.push(filter.visitId);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = (db.prepare(`SELECT COUNT(*) AS n FROM prescriptions ${clause}`).get(...params) as { n: number }).n;
    const rows = db
      .prepare(
        `SELECT ${RX_COLUMNS}, (SELECT COUNT(*) FROM prescription_lines l WHERE l.prescription_id = prescriptions.id) AS lineCount
         FROM prescriptions ${clause} ORDER BY created_at DESC, id LIMIT ? OFFSET ?`,
      )
      .all(...params, filter.limit, filter.offset) as Array<PrescriptionRow & { lineCount: number }>;
    return { rows, total };
  }

  /** Lines (with their prescription) that still await dispensing: issued or partially dispensed, quantity left. */
  ListAwaitingDispense(db: Db): AwaitingLineRow[] {
    return db
      .prepare(
        `SELECT l.id, l.prescription_id AS prescriptionId, l.line_no AS lineNo, l.item_id AS itemId,
                l.drug_name AS drugName, l.strength, l.dose, l.frequency, l.duration_days AS durationDays,
                l.quantity, l.dispensed_quantity AS dispensedQuantity, l.instructions_enc AS instructionsEnc,
                p.patient_id AS patientId, p.status AS prescriptionStatus
           FROM prescription_lines l JOIN prescriptions p ON p.id = l.prescription_id
          WHERE p.status IN ('issued','partially_dispensed') AND l.dispensed_quantity < l.quantity
          ORDER BY p.issued_at, l.line_no`,
      )
      .all() as AwaitingLineRow[];
  }

  /** Lines of the patient's issued prescriptions; the service decides which courses are still active. */
  ListIssuedLinesOfPatient(db: Db, patientId: string, excludePrescriptionId: string | null): ActiveLineRow[] {
    return db
      .prepare(
        `SELECT l.prescription_id AS prescriptionId, l.item_id AS itemId, l.drug_name AS drugName,
                p.issued_at AS issuedAt, l.duration_days AS durationDays
           FROM prescription_lines l JOIN prescriptions p ON p.id = l.prescription_id
          WHERE p.patient_id = ? AND p.status IN ('issued','partially_dispensed','dispensed')
            AND p.issued_at IS NOT NULL AND p.id <> ?`,
      )
      .all(patientId, excludePrescriptionId ?? '') as ActiveLineRow[];
  }

  DecryptNotes(row: PrescriptionRow): string | null {
    return this.cipher.DecryptNullable(row.notesEnc, `prescriptions.notes_enc.${row.id}`);
  }

  DecryptOverrideReason(row: PrescriptionRow): string | null {
    return this.cipher.DecryptNullable(row.overrideReasonEnc, `prescriptions.allergy_override_reason_enc.${row.id}`);
  }

  DecryptInstructions(line: LineRow): string | null {
    return this.cipher.DecryptNullable(line.instructionsEnc, `prescription_lines.instructions_enc.${line.id}`);
  }
}
