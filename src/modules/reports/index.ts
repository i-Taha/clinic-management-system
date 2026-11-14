import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import { BuildSubscriptions } from './events/invalidation-subscriptions';
import manifestJson from './module.manifest.json';
import { RegisterDashboardRoutes } from './routes/dashboard-routes';
import { RegisterReportRoutes } from './routes/report-routes';
import { BuildServices, type ReportServices } from './service/build-services';
import type { DashboardView } from './types/report-types';

export const manifest = manifestJson as ModuleManifest;

export type { DashboardView, Widget } from './types/report-types';

let active: ReportServices | null = null;

/**
 * Role dashboard for another module or the shell (component-design M8). `role` is a role id such as 'doctor';
 * `userId` scopes doctor dashboards to their own data. Served from the 30 s cache.
 */
export function GetDashboard(role: string, userId: string): DashboardView {
  if (!active) throw new Error('Reports module (RPT) is not initialized');
  return active.dashboard.Get({ userId, username: userId, roleId: role, sourceIp: null, permissions: ['reports.view'] });
}

/** Reports & Dashboard (RPT, M8). Public interface of this module = this file only. */
export function CreateModule(ctx: ModuleContext): ClinicModule {
  const services = BuildServices(ctx);
  const router = ctx.http.CreateRouter();
  RegisterDashboardRoutes(router, { ctx, services });
  RegisterReportRoutes(router, { ctx, services });
  active = services;
  return {
    code: 'RPT',
    manifest,
    router,
    subscriptions: BuildSubscriptions(services.dashboard),
    Shutdown: () => {
      if (active === services) active = null;
    },
  };
}
