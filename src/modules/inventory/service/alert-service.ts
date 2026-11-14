import { DaysBetween, NearExpiryDays, Today, type InventoryDeps } from './inventory-deps';
import type { AlertsView, ExpiryAlert } from '../types/inventory-types';

function ToExpiryAlert(
  row: { id: string; itemId: string; itemName: string; batchNumber: string; expiryDate: string; quantityOnHand: number },
  today: string,
): ExpiryAlert {
  return {
    batchId: row.id,
    itemId: row.itemId,
    itemName: row.itemName,
    batchNumber: row.batchNumber,
    expiryDate: row.expiryDate,
    daysToExpiry: DaysBetween(today, row.expiryDate),
    quantityOnHand: row.quantityOnHand,
  };
}

function AddDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export class AlertService {
  /** Alerts already announced in this process, so StockLow / StockNearExpiry fire once per condition. */
  private readonly lowNotified = new Set<string>();
  private readonly expiryNotified = new Set<string>();

  constructor(private readonly deps: InventoryDeps) {}

  /** Low stock (available <= reorder level, level > 0), near-expiry and expired batches with stock. */
  GetAlerts(): AlertsView {
    const { ctx, items, batches } = this.deps;
    const today = Today(ctx);
    const nearDays = NearExpiryDays(ctx);
    const lowStock = items.ListLowStock(today).map((row) => ({
      itemId: row.id,
      sku: row.sku,
      name: row.name,
      unit: row.unit,
      reorderLevel: row.reorderLevel,
      availableQuantity: row.availableQuantity,
    }));
    const expiring = batches.ListExpiringUntil(AddDays(today, nearDays)).map((row) => ToExpiryAlert(row, today));
    return {
      lowStock,
      nearExpiry: expiring.filter((alert) => alert.daysToExpiry > 0),
      expired: expiring.filter((alert) => alert.daysToExpiry <= 0),
      nearExpiryDays: nearDays,
    };
  }

  /**
   * Publishes StockLow / StockNearExpiry for conditions not announced yet. Call after a committed stock change
   * (and when the alerts are read); a cleared condition is forgotten so it can fire again later.
   */
  Refresh(): AlertsView {
    const alerts = this.GetAlerts();
    const lowIds = new Set(alerts.lowStock.map((alert) => alert.itemId));
    const expiryIds = new Set(alerts.nearExpiry.map((alert) => alert.batchId));
    for (const alert of alerts.lowStock) {
      if (this.lowNotified.has(alert.itemId)) continue;
      this.lowNotified.add(alert.itemId);
      this.deps.ctx.Publish('StockLow', { itemId: alert.itemId });
    }
    for (const alert of alerts.nearExpiry) {
      if (this.expiryNotified.has(alert.batchId)) continue;
      this.expiryNotified.add(alert.batchId);
      this.deps.ctx.Publish('StockNearExpiry', { itemId: alert.itemId, batchId: alert.batchId });
    }
    for (const id of this.lowNotified) if (!lowIds.has(id)) this.lowNotified.delete(id);
    for (const id of this.expiryNotified) if (!expiryIds.has(id)) this.expiryNotified.delete(id);
    return alerts;
  }
}
