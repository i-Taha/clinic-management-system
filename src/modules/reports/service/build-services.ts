import type { ModuleContext } from '../../../shared/module-api';
import { ReportQueryGateway } from '../repository/report-query-gateway';
import { DashboardService } from './dashboard-service';
import { DoctorDirectory } from './doctor-directory';
import { ExportService } from './export-service';
import { DEFAULT_NEAR_EXPIRY_DAYS, NEAR_EXPIRY_SETTING_KEY, type ReportDeps } from './report-support';
import { ReportService } from './report-service';

export interface ReportServices {
  dashboard: DashboardService;
  reports: ReportService;
  exports: ExportService;
}

/** Near-expiry window from SET (INV's setting); a missing or invalid value falls back to the default. */
function NearExpiryDays(ctx: ModuleContext): number {
  try {
    const value = ctx.ports.settings.GetSettingOr<number>(NEAR_EXPIRY_SETTING_KEY, DEFAULT_NEAR_EXPIRY_DAYS);
    if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 365) return value;
  } catch {
    // settings unavailable: use the default
  }
  return DEFAULT_NEAR_EXPIRY_DAYS;
}

export function BuildServices(ctx: ModuleContext): ReportServices {
  const gateway = new ReportQueryGateway(ctx.reports, ctx.logger);
  const deps: ReportDeps = {
    gateway,
    directory: new DoctorDirectory(gateway),
    clock: ctx.clock,
    NearExpiryDays: () => NearExpiryDays(ctx),
  };
  const reports = new ReportService(deps, ctx.ports.audit);
  return {
    dashboard: new DashboardService(deps, ctx.ports.audit),
    reports,
    exports: new ExportService(ctx, reports, ctx.ports.audit),
  };
}
