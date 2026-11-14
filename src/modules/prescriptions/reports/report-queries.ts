import { z } from 'zod';
import type { ReportQueryRegistry } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';

/** What the registration needs from the ModuleContext (a subset so it can be unit-tested without a full context). */
export interface ReportQueryContext {
  db: Db;
  reports: ReportQueryRegistry;
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const issuedParams = z.object({ from: isoDate, to: isoDate, doctorId: z.string().min(1).optional() });

export interface IssuedByDayRow {
  day: string;
  count: number;
}

/** Prescriptions issued per UTC day (issued_at is a UTC instant); drafts and cancelled ones are not counted. */
function IssuedByDay(db: Db, params: Record<string, unknown>): IssuedByDayRow[] {
  const { from, to, doctorId } = issuedParams.parse(params);
  const doctorFilter = doctorId === undefined ? '' : 'AND doctor_id = ?';
  const args = doctorId === undefined ? [from, to] : [from, to, doctorId];
  return db
    .prepare(
      `SELECT substr(issued_at, 1, 10) AS day, COUNT(*) AS count FROM prescriptions
       WHERE status IN ('issued','partially_dispensed','dispensed') AND issued_at IS NOT NULL
         AND substr(issued_at, 1, 10) BETWEEN ? AND ? ${doctorFilter}
       GROUP BY day ORDER BY day`,
    )
    .all(...args) as IssuedByDayRow[];
}

/** Issued or partly dispensed prescriptions that still have at least one undispensed line. */
function PendingDispense(db: Db): { count: number } {
  return db
    .prepare(
      `SELECT COUNT(*) AS count FROM prescriptions p
       WHERE p.status IN ('issued','partially_dispensed')
         AND EXISTS (SELECT 1 FROM prescription_lines l
                     WHERE l.prescription_id = p.id AND l.dispensed_quantity < l.quantity)`,
    )
    .get() as { count: number };
}

/** Read-only report queries of RX for RPT (architecture 4: RPT never reads foreign tables). Counts only, no PHI. */
export function RegisterReportQueries(ctx: ReportQueryContext): void {
  // Unit-test contexts of this module may be built without the registry.
  const registry: ReportQueryRegistry | undefined = ctx.reports;
  if (!registry) return;
  registry.Register({
    moduleCode: 'RX',
    name: 'prescriptions.issuedByDay',
    Execute: (params) => IssuedByDay(ctx.db, params),
  });
  registry.Register({
    moduleCode: 'RX',
    name: 'prescriptions.pendingDispense',
    Execute: () => PendingDispense(ctx.db),
  });
}
