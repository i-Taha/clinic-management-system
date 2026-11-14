import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import { WidgetParamsSchema } from '../validation/report-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

/** US-RPT-001: role-based dashboard. Aggregate counts only, no PHI beyond what the role may see. */
export function RegisterDashboardRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get('/dashboard', Authorize('reports.view'), (req, res) => {
    SendOk(res, services.dashboard.Get(ActorFrom(req)));
  });

  router.get(
    '/dashboard/widgets/:widgetId',
    Authorize('reports.view'),
    Validate({ params: WidgetParamsSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, { widgetId: string }>(req);
      SendOk(res, services.dashboard.GetWidget(ActorFrom(req), params.widgetId));
    },
  );
}
