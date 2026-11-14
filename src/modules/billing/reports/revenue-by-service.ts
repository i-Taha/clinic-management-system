import type { Db } from '../../../shared/db';
import { AllocateCents } from './allocate-cents';
import { ListInvoiceMovements } from './invoice-movements';
import { rangeParams, type RevenueRow } from './report-params';

interface LineWeight {
  key: string;
  label: string;
  lineTotalCents: number;
}

const UNLISTED = { key: 'unlisted', label: 'Unlisted' };

function LoadLines(db: Db, invoiceId: string): LineWeight[] {
  return db
    .prepare(
      `SELECT COALESCE(s.code, ?) AS key, COALESCE(s.name, ?) AS label, l.line_total_cents AS lineTotalCents
       FROM invoice_lines l LEFT JOIN services s ON s.id = l.service_id
       WHERE l.invoice_id = ? ORDER BY l.rowid`,
    )
    .all(UNLISTED.key, UNLISTED.label, invoiceId) as LineWeight[];
}

/**
 * A payment belongs to an invoice, not to a service, so each payment and approved refund is attributed to the
 * invoice's lines in proportion to their totals (whole cents, nothing lost: see AllocateCents).
 */
export function RevenueByService(db: Db, params: Record<string, unknown>): RevenueRow[] {
  const { from, to } = rangeParams.parse(params);
  const totals = new Map<string, RevenueRow>();
  for (const movement of ListInvoiceMovements(db, from, to)) {
    const lines = LoadLines(db, movement.invoiceId);
    const weights = lines.map((line) => line.lineTotalCents);
    const gross = AllocateCents(movement.grossCents, weights);
    const refunds = AllocateCents(movement.refundsCents, weights);
    lines.forEach((line, index) => {
      const row = totals.get(line.key) ?? { key: line.key, label: line.label, grossCents: 0, refundsCents: 0 };
      row.grossCents += gross[index] ?? 0;
      row.refundsCents += refunds[index] ?? 0;
      totals.set(line.key, row);
    });
  }
  return [...totals.values()].sort((left, right) => left.key.localeCompare(right.key));
}
