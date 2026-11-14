import type { Db } from '../../../shared/db';
import type { PaymentRecord } from '../types/billing-types';

const COLUMNS = `id, invoice_id AS invoiceId, method, amount_cents AS amountCents, reference,
  is_simulated AS isSimulated, received_by AS receivedBy, received_at AS receivedAt`;

interface PaymentRow extends Omit<PaymentRecord, 'isSimulated'> {
  isSimulated: number;
}

function ToRecord(row: PaymentRow): PaymentRecord {
  return { ...row, isSimulated: row.isSimulated === 1 };
}

export class PaymentRepository {
  constructor(private readonly db: Db) {}

  Insert(record: PaymentRecord, handle: Db = this.db): void {
    handle
      .prepare(
        `INSERT INTO payments (id, invoice_id, method, amount_cents, reference, is_simulated, received_by, received_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.id,
        record.invoiceId,
        record.method,
        record.amountCents,
        record.reference,
        record.isSimulated ? 1 : 0,
        record.receivedBy,
        record.receivedAt,
      );
  }

  FindById(id: string, handle: Db = this.db): PaymentRecord | null {
    const row = handle.prepare(`SELECT ${COLUMNS} FROM payments WHERE id = ?`).get(id) as PaymentRow | undefined;
    return row ? ToRecord(row) : null;
  }

  ListByInvoice(invoiceId: string, handle: Db = this.db): PaymentRecord[] {
    const rows = handle
      .prepare(`SELECT ${COLUMNS} FROM payments WHERE invoice_id = ? ORDER BY received_at, rowid`)
      .all(invoiceId) as PaymentRow[];
    return rows.map(ToRecord);
  }
}
