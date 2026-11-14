import { z } from 'zod';
import type { ClockPort, ReportQueryRegistry } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import { DaysBetween } from '../service/inventory-deps';

/** What the registration needs from the ModuleContext (a subset so it can be unit-tested without a full context). */
export interface ReportQueryContext {
  db: Db;
  clock: ClockPort;
  reports: ReportQueryRegistry;
}

const MS_PER_DAY = 86_400_000;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const todayParams = z.object({ today: isoDate.optional() });
const expiryParams = z.object({ today: isoDate.optional(), withinDays: z.number().int().min(1).max(365).default(30) });

export interface StockStatusRow {
  itemId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  reorderLevel: number;
  availableQuantity: number;
  onHandQuantity: number;
  isLow: boolean;
}

export interface ExpiringBatchReportRow {
  itemId: string;
  itemName: string;
  batchNumber: string;
  expiryDate: string;
  daysToExpiry: number;
  quantityOnHand: number;
}

function AddDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Active items with available (non-expired) and on-hand quantities; low = reorder level > 0 and available <= level. */
function StockStatus(ctx: ReportQueryContext, params: Record<string, unknown>): StockStatusRow[] {
  const today = todayParams.parse(params).today ?? ctx.clock.NowIso().slice(0, 10);
  const rows = ctx.db
    .prepare(
      `SELECT i.id AS itemId, i.sku AS sku, i.name AS name, i.category AS category, i.unit AS unit,
              i.reorder_level AS reorderLevel,
              COALESCE((SELECT SUM(b.quantity_on_hand) FROM inventory_batches b
                        WHERE b.item_id = i.id AND b.expiry_date > ?), 0) AS availableQuantity,
              COALESCE((SELECT SUM(b.quantity_on_hand) FROM inventory_batches b WHERE b.item_id = i.id), 0) AS onHandQuantity
       FROM inventory_items i WHERE i.is_active = 1 ORDER BY i.name COLLATE NOCASE`,
    )
    .all(today) as Array<Omit<StockStatusRow, 'isLow'>>;
  return rows.map((row) => ({ ...row, isLow: row.reorderLevel > 0 && row.availableQuantity <= row.reorderLevel }));
}

/** Batches with stock that expire within the window (daysToExpiry <= 0 means already expired). */
function ExpiringBatches(ctx: ReportQueryContext, params: Record<string, unknown>): ExpiringBatchReportRow[] {
  const parsed = expiryParams.parse(params);
  const today = parsed.today ?? ctx.clock.NowIso().slice(0, 10);
  const rows = ctx.db
    .prepare(
      `SELECT i.id AS itemId, i.name AS itemName, b.batch_number AS batchNumber, b.expiry_date AS expiryDate,
              b.quantity_on_hand AS quantityOnHand
       FROM inventory_batches b JOIN inventory_items i ON i.id = b.item_id
       WHERE i.is_active = 1 AND b.quantity_on_hand > 0 AND b.expiry_date <= ?
       ORDER BY b.expiry_date ASC, i.name COLLATE NOCASE ASC`,
    )
    .all(AddDays(today, parsed.withinDays)) as Array<Omit<ExpiringBatchReportRow, 'daysToExpiry'>>;
  return rows.map((row) => ({ ...row, daysToExpiry: DaysBetween(today, row.expiryDate) }));
}

/** Read-only report queries of INV for RPT (stock and expiry; no patient data). */
export function RegisterReportQueries(ctx: ReportQueryContext): void {
  // Unit-test contexts of this module may be built without the registry.
  const registry: ReportQueryRegistry | undefined = ctx.reports;
  if (!registry) return;
  registry.Register({
    moduleCode: 'INV',
    name: 'inventory.stockStatus',
    Execute: (params) => StockStatus(ctx, params),
  });
  registry.Register({
    moduleCode: 'INV',
    name: 'inventory.expiringBatches',
    Execute: (params) => ExpiringBatches(ctx, params),
  });
}
