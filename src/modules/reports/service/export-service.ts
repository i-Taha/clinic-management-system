import type { AuditPort } from '../../../shared/contracts';
import { AppError } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { Actor, ReportName } from '../types/report-types';
import type { ReportFilters } from '../validation/report-schemas';
import { CountRows, ReportToCsv } from './csv-writer';
import type { ReportService } from './report-service';

/** Largest number of data rows one export may contain; bigger results must be narrowed (no silent truncation). */
export const MAX_EXPORT_ROWS = 5000;

export interface CsvExport {
  filename: string;
  csv: string;
}

function FilterSummary(filters: ReportFilters): string {
  const keys = Object.keys(filters).filter((key) => filters[key as keyof ReportFilters] !== undefined);
  return keys.length > 0 ? keys.join(',') : 'defaults';
}

/** US-RPT-005: CSV and print export. Needs reports.export (route) + a reason; audited BEFORE any data is returned. */
export class ExportService {
  constructor(
    private readonly ctx: ModuleContext,
    private readonly reports: ReportService,
    private readonly audit: AuditPort,
  ) {}

  ExportCsv(actor: Actor, name: ReportName, filters: ReportFilters, reason: string): CsvExport {
    const result = this.reports.Run(actor, name, filters);
    if (!result.available) {
      throw AppError.BusinessRule('BR-RPT-02', result.unavailableNote ?? 'This report is not available.');
    }
    const rows = CountRows(result);
    if (rows > MAX_EXPORT_ROWS) {
      throw AppError.BusinessRule(
        'BR-RPT-02',
        `The export would contain ${rows} rows (limit ${MAX_EXPORT_ROWS}). Narrow the date range and try again.`,
      );
    }
    this.RecordAudit(actor, 'report.export', name, reason, `csv rows=${rows} filters=${FilterSummary(filters)}`);
    const day = this.ctx.clock.NowIso().slice(0, 10);
    return { filename: `report-${name}-${day}.csv`, csv: ReportToCsv(result) };
  }

  /** The print view is rendered by the browser; this records who printed which report and why (BR-RPT-02). */
  RecordPrint(actor: Actor, name: ReportName, reason: string): { printedAt: string } {
    this.reports.AssertAccess(actor, name);
    this.RecordAudit(actor, 'report.print', name, reason, 'print view');
    return { printedAt: this.ctx.clock.NowIso() };
  }

  /** Audit row in its own short transaction; if it fails nothing is returned (fail closed). */
  private RecordAudit(actor: Actor, action: string, name: ReportName, reason: string, summary: string): void {
    this.ctx.WithTransaction((db) =>
      this.audit.Record(
        {
          action,
          outcome: 'success',
          entityType: 'report',
          entityId: name,
          summary,
          reason,
          userId: actor.userId,
          username: actor.username,
          roleId: actor.roleId,
          sourceIp: actor.sourceIp,
        },
        db,
      ),
    );
  }
}
