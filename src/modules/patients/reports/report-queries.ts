import { z } from 'zod';
import type { ReportQueryRegistry } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';

/** What the registration needs from the ModuleContext (a subset so it can be unit-tested without a full context). */
export interface ReportQueryContext {
  db: Db;
  reports: ReportQueryRegistry;
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const rangeParams = z.object({ from: isoDate, to: isoDate });

export interface RegisteredByDayRow {
  day: string;
  count: number;
}

export interface PatientTotals {
  total: number;
  active: number;
}

/** New registrations per UTC calendar day (created_at is stored as a UTC instant). Counts only, no PHI. */
function RegisteredByDay(db: Db, params: Record<string, unknown>): RegisteredByDayRow[] {
  const { from, to } = rangeParams.parse(params);
  return db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count FROM patients
       WHERE substr(created_at, 1, 10) BETWEEN ? AND ? GROUP BY day ORDER BY day`,
    )
    .all(from, to) as RegisteredByDayRow[];
}

function Totals(db: Db): PatientTotals {
  return db
    .prepare('SELECT COUNT(*) AS total, COALESCE(SUM(is_active), 0) AS active FROM patients')
    .get() as PatientTotals;
}

/** Read-only report queries of PAT for RPT (architecture 4: RPT never reads foreign tables). */
export function RegisterReportQueries(ctx: ReportQueryContext): void {
  // Unit-test contexts of this module may be built without the registry.
  const registry: ReportQueryRegistry | undefined = ctx.reports;
  if (!registry) return;
  registry.Register({
    moduleCode: 'PAT',
    name: 'patients.registeredByDay',
    Execute: (params) => RegisteredByDay(ctx.db, params),
  });
  registry.Register({ moduleCode: 'PAT', name: 'patients.totals', Execute: () => Totals(ctx.db) });
}
