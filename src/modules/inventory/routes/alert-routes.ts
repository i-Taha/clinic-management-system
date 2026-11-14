import type { Router } from 'express';
import type { RouteDeps } from './route-support';

/** US-INV-005: low-stock, near-expiry and expired alerts. Reading them also announces new StockLow/StockNearExpiry events. */
export function RegisterAlertRoutes(router: Router, { ctx, services }: RouteDeps): void {
  router.get('/inventory/alerts', ctx.http.Authorize('inventory.read'), (_req, res) => {
    ctx.http.SendOk(res, services.alerts.Refresh());
  });
}
