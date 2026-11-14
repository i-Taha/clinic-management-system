import type { ReportQueryRegistry } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import { AuditRepository } from '../repository/audit-repository';

/** What the registration needs from the ModuleContext (a subset so it can be unit-tested without a full context). */
export interface ReportQueryContext {
  db: Db;
  reports: ReportQueryRegistry;
}

export interface IntegritySummary {
  chainOk: boolean;
  lastVerifiedAt: string | null;
  openBreakGlassReviews: number;
}

/** Break-glass starts (as written to the audit log by AUT) that have no matching review row yet. */
function CountOpenBreakGlassReviews(db: Db): number {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count FROM audit_log s
       WHERE s.action = 'breakglass.started' AND s.break_glass_id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM audit_log r
                         WHERE r.action = 'breakglass.reviewed' AND r.break_glass_id = s.break_glass_id)`,
    )
    .get() as { count: number };
  return row.count;
}

/**
 * Chain state is taken from the latest full verification (the same source as the integrity banner): an
 * unverified chain is not reported as broken. Counts and a timestamp only.
 */
function BuildSummary(db: Db, repository: AuditRepository): IntegritySummary {
  const latest = repository.FindLatestVerification(db);
  return {
    chainOk: latest === undefined || latest.outcome === 'success',
    lastVerifiedAt: latest?.occurredAt ?? null,
    openBreakGlassReviews: CountOpenBreakGlassReviews(db),
  };
}

/** Read-only report query of AUD for the Admin dashboard widget (RPT never reads foreign tables). */
export function RegisterReportQueries(ctx: ReportQueryContext): void {
  // Unit-test contexts of this module may be built without the registry.
  const registry: ReportQueryRegistry | undefined = ctx.reports;
  if (!registry) return;
  const repository = new AuditRepository();
  registry.Register({
    moduleCode: 'AUD',
    name: 'audit.integritySummary',
    Execute: () => BuildSummary(ctx.db, repository),
  });
}
