import type { AuditPort } from '../../../shared/contracts';
import { AppError } from '../../../shared/http';
import type { Actor, ReportCatalogEntry, ReportName, ReportResult } from '../types/report-types';
import { REPORT_NAMES } from '../types/report-types';
import type { ReportFilters } from '../validation/report-schemas';
import { RunAppointmentReport } from './appointment-report';
import { RunOutstandingReport } from './outstanding-report';
import { RunPatientReport } from './patient-report';
import { CanOpenReport, REPORT_DESCRIPTIONS, REPORT_TITLES } from './report-access';
import type { ReportDeps } from './report-support';
import { RunRevenueReport } from './revenue-report';
import { RunStockReport } from './stock-report';

/** Role-checked access to the five reports (US-RPT-002..004). Denials are audited (G-14). */
export class ReportService {
  constructor(
    private readonly deps: ReportDeps,
    private readonly audit: AuditPort,
  ) {}

  /** Reports the caller's role may open; `canExport` reflects the reports.export permission. */
  Catalog(actor: Actor): ReportCatalogEntry[] {
    const canExport = actor.permissions.includes('reports.export');
    return REPORT_NAMES.filter((name) => CanOpenReport(actor.roleId, name)).map((name) => ({
      name,
      title: REPORT_TITLES[name],
      description: REPORT_DESCRIPTIONS[name],
      canExport,
    }));
  }

  /** Throws 403 (and audits the denial) when the role is not entitled to this report. */
  AssertAccess(actor: Actor, name: ReportName): void {
    if (CanOpenReport(actor.roleId, name)) return;
    this.AuditDenied(actor, name, `role ${actor.roleId} may not open report ${name}`);
    throw AppError.Forbidden();
  }

  private AuditDenied(actor: Actor, name: ReportName, summary: string): void {
    this.audit.Record({
      action: 'report.denied',
      outcome: 'denied',
      entityType: 'report',
      entityId: name,
      summary,
      userId: actor.userId,
      username: actor.username,
      roleId: actor.roleId,
      sourceIp: actor.sourceIp,
    });
  }

  /** F-06: a doctor asking for another doctor's appointments is a service-level 403 and is audited (IDs only). */
  private RunAppointments(actor: Actor, filters: ReportFilters): ReportResult {
    try {
      return RunAppointmentReport(this.deps, actor, filters);
    } catch (error) {
      if (error instanceof AppError && error.status === 403) {
        this.AuditDenied(actor, 'appointments', 'doctor filter outside own appointments');
      }
      throw error;
    }
  }

  Run(actor: Actor, name: ReportName, filters: ReportFilters): ReportResult {
    this.AssertAccess(actor, name);
    switch (name) {
      case 'appointments':
        return this.RunAppointments(actor, filters);
      case 'patients':
        return RunPatientReport(this.deps, filters);
      case 'revenue':
        return RunRevenueReport(this.deps, filters);
      case 'outstanding':
        return RunOutstandingReport(this.deps, filters);
      case 'stock':
        return RunStockReport(this.deps, filters);
    }
  }
}
