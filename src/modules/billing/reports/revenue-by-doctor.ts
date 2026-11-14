import type { Db } from '../../../shared/db';
import type { VisitBillingSource } from '../types/ports';
import { ListInvoiceMovements } from './invoice-movements';
import { rangeParams, type RevenueRow } from './report-params';

export const UNASSIGNED_DOCTOR_KEY = 'unassigned';

/**
 * Revenue per treating doctor (`staff_profiles.id`). The doctor comes from the invoice's visit through VIS's
 * public API (BIL never reads the visits table); invoices without a visit are grouped under 'unassigned'.
 * Throws when VIS is unavailable so RPT shows "not available" instead of a wrong split.
 */
export function RevenueByDoctor(db: Db, visits: VisitBillingSource, params: Record<string, unknown>): RevenueRow[] {
  const { from, to } = rangeParams.parse(params);
  const doctorOfVisit = new Map<string, string>();
  const totals = new Map<string, RevenueRow>();
  for (const movement of ListInvoiceMovements(db, from, to)) {
    let key = UNASSIGNED_DOCTOR_KEY;
    if (movement.visitId !== null) {
      if (!doctorOfVisit.has(movement.visitId)) {
        const summary = visits.GetVisitSummaryForBilling(movement.visitId);
        doctorOfVisit.set(movement.visitId, summary?.doctorId ?? UNASSIGNED_DOCTOR_KEY);
      }
      key = doctorOfVisit.get(movement.visitId) ?? UNASSIGNED_DOCTOR_KEY;
    }
    const row = totals.get(key) ?? { key, grossCents: 0, refundsCents: 0 };
    row.grossCents += movement.grossCents;
    row.refundsCents += movement.refundsCents;
    totals.set(key, row);
  }
  return [...totals.values()].sort((left, right) => left.key.localeCompare(right.key));
}
