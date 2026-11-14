import { z } from 'zod';
import type { ReportQueryRegistry } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';

/** What the registration needs from the ModuleContext (a subset so it can be unit-tested without a full context). */
export interface ReportQueryContext {
  db: Db;
  reports: ReportQueryRegistry;
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const rangeParams = z.object({ from: isoDate, to: isoDate, doctorId: z.string().min(1).optional() });

export interface VisitSummary {
  startedInRange: number;
  completedInRange: number;
  openNow: number;
}

export interface LastEncounterRow {
  patientId: string;
  lastEncounterAt: string | null;
}

/** Visit counts (UTC calendar days). No clinical content, no patient identifiers. */
function Summary(db: Db, params: Record<string, unknown>): VisitSummary {
  const { from, to, doctorId } = rangeParams.parse(params);
  const doctorSql = doctorId ? 'AND doctor_id = ?' : '';
  const extra = doctorId ? [doctorId] : [];
  const count = (sql: string, ...values: string[]): number =>
    (db.prepare(sql).get(...values, ...extra) as { n: number }).n;
  return {
    startedInRange: count(
      `SELECT COUNT(*) AS n FROM visits WHERE substr(started_at, 1, 10) BETWEEN ? AND ? ${doctorSql}`,
      from,
      to,
    ),
    completedInRange: count(
      `SELECT COUNT(*) AS n FROM visits WHERE status = 'completed' AND substr(ended_at, 1, 10) BETWEEN ? AND ? ${doctorSql}`,
      from,
      to,
    ),
    openNow: count(`SELECT COUNT(*) AS n FROM visits WHERE status = 'open' ${doctorSql}`),
  };
}

/** Most recent encounter per patient (patient IDs only), for SET's retention review (US-SET-006). */
function LastEncounterByPatient(db: Db): LastEncounterRow[] {
  return db
    .prepare(
      `SELECT patient_id AS patientId, MAX(COALESCE(ended_at, started_at)) AS lastEncounterAt
       FROM visits GROUP BY patient_id ORDER BY patient_id`,
    )
    .all() as LastEncounterRow[];
}

/** Read-only report queries of VIS for RPT and SET. */
export function RegisterReportQueries(ctx: ReportQueryContext): void {
  // Unit-test contexts of this module may be built without the registry.
  const registry: ReportQueryRegistry | undefined = ctx.reports;
  if (!registry) return;
  registry.Register({ moduleCode: 'VIS', name: 'visits.summary', Execute: (params) => Summary(ctx.db, params) });
  registry.Register({
    moduleCode: 'VIS',
    name: 'retention.lastEncounterByPatient',
    Execute: () => LastEncounterByPatient(ctx.db),
  });
}
