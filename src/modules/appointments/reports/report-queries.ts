import { z } from 'zod';
import type { ReportQueryRegistry } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import { DayBounds, ToLocalDate } from '../types/time-utils';

/** What the registration needs from the ModuleContext (a subset so it can be unit-tested without a full context). */
export interface ReportQueryContext {
  db: Db;
  reports: ReportQueryRegistry;
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const rangeParams = z.object({ from: isoDate, to: isoDate, doctorId: z.string().min(1).optional() });

export interface CountByDayRow {
  day: string;
  status: string;
  count: number;
}

export interface CountByStatusRow {
  status: string;
  count: number;
}

function LoadRows(db: Db, params: Record<string, unknown>): Array<{ startAt: string; status: string }> {
  const { from, to, doctorId } = rangeParams.parse(params);
  const startIso = DayBounds(from).startIso;
  const endIso = DayBounds(to).endIso;
  const doctorSql = doctorId ? 'AND doctor_id = ?' : '';
  const values = doctorId ? [startIso, endIso, doctorId] : [startIso, endIso];
  return db
    .prepare(`SELECT start_at AS startAt, status FROM appointments WHERE start_at >= ? AND start_at < ? ${doctorSql}`)
    .all(...values) as Array<{ startAt: string; status: string }>;
}

/** Counts per clinic-local day and status (appointments are stored as UTC instants). */
function CountByDay(db: Db, params: Record<string, unknown>): CountByDayRow[] {
  const counts = new Map<string, number>();
  for (const row of LoadRows(db, params)) {
    const key = `${ToLocalDate(new Date(row.startAt))}|${row.status}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ day: key.slice(0, 10), status: key.slice(11), count }))
    .sort((a, b) => a.day.localeCompare(b.day) || a.status.localeCompare(b.status));
}

function CountByStatus(db: Db, params: Record<string, unknown>): CountByStatusRow[] {
  const counts = new Map<string, number>();
  for (const row of LoadRows(db, params)) counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
  return [...counts.entries()]
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => a.status.localeCompare(b.status));
}

/** Read-only report queries of APT for RPT (counts only, no patient data). Dates are clinic-local YYYY-MM-DD. */
export function RegisterReportQueries(ctx: ReportQueryContext): void {
  // Unit-test contexts of this module may be built without the registry.
  const registry: ReportQueryRegistry | undefined = ctx.reports;
  if (!registry) return;
  registry.Register({
    moduleCode: 'APT',
    name: 'appointments.countByDay',
    Execute: (params) => CountByDay(ctx.db, params),
  });
  registry.Register({
    moduleCode: 'APT',
    name: 'appointments.countByStatus',
    Execute: (params) => CountByStatus(ctx.db, params),
  });
}
