import type { Db } from '../../../shared/db';

export interface InvoiceMovement {
  invoiceId: string;
  visitId: string | null;
  grossCents: number;
  refundsCents: number;
}

/** Money received and APPROVED refunds in the range, summed per invoice (days as in RevenueByDay). */
export function ListInvoiceMovements(db: Db, from: string, to: string): InvoiceMovement[] {
  const rows = db
    .prepare(
      `SELECT i.id AS invoiceId, i.visit_id AS visitId,
              COALESCE((SELECT SUM(p.amount_cents) FROM payments p
                        WHERE p.invoice_id = i.id AND substr(p.received_at, 1, 10) BETWEEN ? AND ?), 0) AS grossCents,
              COALESCE((SELECT SUM(r.amount_cents) FROM refunds r
                        WHERE r.invoice_id = i.id AND r.status = 'approved'
                          AND substr(r.decided_at, 1, 10) BETWEEN ? AND ?), 0) AS refundsCents
       FROM invoices i`,
    )
    .all(from, to, from, to) as InvoiceMovement[];
  return rows.filter((row) => row.grossCents !== 0 || row.refundsCents !== 0);
}
