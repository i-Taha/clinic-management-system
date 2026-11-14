import type { Db } from '../../../shared/db';
import { rangeParams } from './report-params';

export interface PaymentMethodRow {
  method: string;
  count: number;
  amountCents: number;
}

/** Payments received in the range, grouped by method (cash / card_simulated). */
export function PaymentsByMethod(db: Db, params: Record<string, unknown>): PaymentMethodRow[] {
  const { from, to } = rangeParams.parse(params);
  return db
    .prepare(
      `SELECT method, COUNT(*) AS count, SUM(amount_cents) AS amountCents FROM payments
       WHERE substr(received_at, 1, 10) BETWEEN ? AND ? GROUP BY method ORDER BY method`,
    )
    .all(from, to) as PaymentMethodRow[];
}
