import type { FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import type { AbnormalFlag, LabOrderRow, LabOrderStatus, LabPriority, LabResultRow } from '../types/rx-types';

const ORDER_COLUMNS = `id, visit_id AS visitId, patient_id AS patientId, test_name AS testName, priority, status,
  notes_enc AS notesEnc, ordered_by AS orderedBy, ordered_at AS orderedAt`;

const RESULT_COLUMNS = `id, lab_order_id AS labOrderId, result_enc AS resultEnc, unit, reference_range AS referenceRange,
  abnormal_flag AS abnormalFlag, comment_enc AS commentEnc, entered_by AS enteredBy, entered_at AS enteredAt`;

export interface NewLabOrder {
  id: string;
  visitId: string;
  patientId: string;
  testName: string;
  priority: LabPriority;
  notes: string | null;
  orderedBy: string;
  orderedAt: string;
}

export interface ResultValues {
  /** Serialised `{value, history}` document; encrypted here. */
  resultDocument: string;
  unit: string | null;
  referenceRange: string | null;
  abnormalFlag: AbnormalFlag;
  comment: string | null;
  enteredBy: string;
  enteredAt: string;
}

export interface LabOrderFilter {
  status?: LabOrderStatus | undefined;
  visitId?: string | undefined;
  patientId?: string | undefined;
}

/** SQL access for lab orders and results. */
export class LabRepository {
  constructor(private readonly cipher: FieldCipher) {}

  InsertOrder(db: Db, order: NewLabOrder): void {
    db.prepare(
      `INSERT INTO lab_orders (id, visit_id, patient_id, test_name, priority, status, notes_enc, ordered_by, ordered_at)
       VALUES (?, ?, ?, ?, ?, 'ordered', ?, ?, ?)`,
    ).run(
      order.id,
      order.visitId,
      order.patientId,
      order.testName,
      order.priority,
      this.cipher.EncryptNullable(order.notes, `lab_orders.notes_enc.${order.id}`),
      order.orderedBy,
      order.orderedAt,
    );
  }

  FindOrder(db: Db, id: string): LabOrderRow | null {
    return (db.prepare(`SELECT ${ORDER_COLUMNS} FROM lab_orders WHERE id = ?`).get(id) as LabOrderRow | undefined) ?? null;
  }

  SetOrderStatus(db: Db, id: string, status: LabOrderStatus): void {
    db.prepare('UPDATE lab_orders SET status = ? WHERE id = ?').run(status, id);
  }

  ListOrders(db: Db, filter: LabOrderFilter): LabOrderRow[] {
    const where: string[] = [];
    const params: string[] = [];
    for (const [column, value] of [
      ['status', filter.status],
      ['visit_id', filter.visitId],
      ['patient_id', filter.patientId],
    ] as const) {
      if (value) {
        where.push(`${column} = ?`);
        params.push(value);
      }
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    return db
      .prepare(`SELECT ${ORDER_COLUMNS} FROM lab_orders ${clause} ORDER BY ordered_at DESC, id LIMIT 200`)
      .all(...params) as LabOrderRow[];
  }

  FindResult(db: Db, labOrderId: string): LabResultRow | null {
    return (
      (db.prepare(`SELECT ${RESULT_COLUMNS} FROM lab_results WHERE lab_order_id = ?`).get(labOrderId) as LabResultRow | undefined) ?? null
    );
  }

  InsertResult(db: Db, id: string, labOrderId: string, values: ResultValues): void {
    db.prepare(
      `INSERT INTO lab_results (id, lab_order_id, result_enc, unit, reference_range, abnormal_flag, comment_enc, entered_by, entered_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      labOrderId,
      this.cipher.Encrypt(values.resultDocument, `lab_results.result_enc.${id}`),
      values.unit,
      values.referenceRange,
      values.abnormalFlag,
      this.cipher.EncryptNullable(values.comment, `lab_results.comment_enc.${id}`),
      values.enteredBy,
      values.enteredAt,
    );
  }

  UpdateResult(db: Db, id: string, values: ResultValues): void {
    db.prepare(
      `UPDATE lab_results SET result_enc = ?, unit = ?, reference_range = ?, abnormal_flag = ?, comment_enc = ?,
              entered_by = ?, entered_at = ? WHERE id = ?`,
    ).run(
      this.cipher.Encrypt(values.resultDocument, `lab_results.result_enc.${id}`),
      values.unit,
      values.referenceRange,
      values.abnormalFlag,
      this.cipher.EncryptNullable(values.comment, `lab_results.comment_enc.${id}`),
      values.enteredBy,
      values.enteredAt,
      id,
    );
  }

  DecryptOrderNotes(row: LabOrderRow): string | null {
    return this.cipher.DecryptNullable(row.notesEnc, `lab_orders.notes_enc.${row.id}`);
  }

  DecryptResultDocument(row: LabResultRow): string {
    return this.cipher.Decrypt(row.resultEnc, `lab_results.result_enc.${row.id}`);
  }

  DecryptResultComment(row: LabResultRow): string | null {
    return this.cipher.DecryptNullable(row.commentEnc, `lab_results.comment_enc.${row.id}`);
  }
}
