import type { Db } from '../../../shared/db';
import { asOfParams } from './report-params';

export interface OutstandingInvoiceRow {
  invoiceId: string;
  invoiceNumber: string;
  issuedAt: string;
  balanceCents: number;
}

/** Issued or partially paid invoices with a balance above zero that were issued on or before `asOf` (UTC day). */
export function OutstandingInvoices(db: Db, params: Record<string, unknown>): OutstandingInvoiceRow[] {
  const { asOf } = asOfParams.parse(params);
  return db
    .prepare(
      `SELECT id AS invoiceId, invoice_number AS invoiceNumber, issued_at AS issuedAt,
              total_cents - (paid_cents - refunded_cents) AS balanceCents
       FROM invoices
       WHERE status IN ('issued','partially_paid') AND issued_at IS NOT NULL
         AND total_cents > paid_cents - refunded_cents AND substr(issued_at, 1, 10) <= ?
       ORDER BY issued_at, rowid`,
    )
    .all(asOf) as OutstandingInvoiceRow[];
}
