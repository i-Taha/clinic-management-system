import type { Db } from '../../../shared/db';
import { rangeParams, type RevenueRow } from './report-params';

interface DayCents {
  day: string;
  cents: number;
}

/** Payments received per UTC day and APPROVED refunds per day of approval (pending and rejected are ignored). */
export function RevenueByDay(db: Db, params: Record<string, unknown>): RevenueRow[] {
  const { from, to } = rangeParams.parse(params);
  const days = new Map<string, RevenueRow>();
  const Row = (day: string): RevenueRow => {
    const existing = days.get(day);
    if (existing) return existing;
    const created = { key: day, grossCents: 0, refundsCents: 0 };
    days.set(day, created);
    return created;
  };
  const payments = db
    .prepare(
      `SELECT substr(received_at, 1, 10) AS day, SUM(amount_cents) AS cents FROM payments
       WHERE substr(received_at, 1, 10) BETWEEN ? AND ? GROUP BY day`,
    )
    .all(from, to) as DayCents[];
  for (const { day, cents } of payments) Row(day).grossCents = cents;
  const refunds = db
    .prepare(
      `SELECT substr(decided_at, 1, 10) AS day, SUM(amount_cents) AS cents FROM refunds
       WHERE status = 'approved' AND substr(decided_at, 1, 10) BETWEEN ? AND ? GROUP BY day`,
    )
    .all(from, to) as DayCents[];
  for (const { day, cents } of refunds) Row(day).refundsCents = cents;
  return [...days.values()].sort((left, right) => left.key.localeCompare(right.key));
}
