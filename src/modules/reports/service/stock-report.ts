import { expiringBatchRows, QUERY, stockStatusRows } from '../types/query-contract';
import type { ReportResult, ReportSection } from '../types/report-types';
import type { ReportFilters } from '../validation/report-schemas';
import { MarkUnavailable, NewResult, Today, UnavailableNote, type ReportDeps } from './report-support';

type StockRows = NonNullable<ReturnType<typeof LoadStock>>;
type ExpiringRows = NonNullable<ReturnType<typeof LoadExpiring>>;

function LoadStock(deps: ReportDeps, today: string) {
  return deps.gateway.Run(QUERY.inventoryStockStatus, stockStatusRows, { today });
}

function LoadExpiring(deps: ReportDeps, today: string, withinDays: number) {
  return deps.gateway.Run(QUERY.inventoryExpiringBatches, expiringBatchRows, { today, withinDays });
}

function StockSection(stock: StockRows): ReportSection {
  return {
    id: 'stock',
    title: 'Stock by item',
    columns: [
      { key: 'sku', label: 'SKU', kind: 'text' },
      { key: 'name', label: 'Item', kind: 'text' },
      { key: 'category', label: 'Category', kind: 'text' },
      { key: 'unit', label: 'Unit', kind: 'text' },
      { key: 'available', label: 'Available', kind: 'int' },
      { key: 'onHand', label: 'On hand', kind: 'int' },
      { key: 'reorderLevel', label: 'Reorder level', kind: 'int' },
      { key: 'status', label: 'Status', kind: 'text' },
    ],
    rows: stock.map((item) => ({
      sku: item.sku,
      name: item.name,
      category: item.category,
      unit: item.unit,
      available: item.availableQuantity,
      onHand: item.onHandQuantity,
      reorderLevel: item.reorderLevel,
      status: item.isLow ? 'Low stock' : 'OK',
    })),
  };
}

function ExpirySection(expiring: ExpiringRows, withinDays: number): ReportSection {
  return {
    id: 'expiry',
    title: `Expired or expiring within ${withinDays} days`,
    columns: [
      { key: 'item', label: 'Item', kind: 'text' },
      { key: 'batch', label: 'Batch', kind: 'text' },
      { key: 'expiryDate', label: 'Expiry date', kind: 'text' },
      { key: 'daysToExpiry', label: 'Days to expiry', kind: 'int' },
      { key: 'quantity', label: 'Quantity', kind: 'int' },
      { key: 'status', label: 'Status', kind: 'text' },
    ],
    rows: expiring.map((batch) => ({
      item: batch.itemName,
      batch: batch.batchNumber,
      expiryDate: batch.expiryDate,
      daysToExpiry: batch.daysToExpiry,
      quantity: batch.quantityOnHand,
      status: batch.daysToExpiry <= 0 ? 'Expired' : 'Near expiry',
    })),
  };
}

/** US-RPT-004: stock per item with low-stock flags, and batches expired or nearing expiry (INV queries). */
export function RunStockReport(deps: ReportDeps, filters: ReportFilters): ReportResult {
  const today = Today(deps.clock);
  const withinDays = filters.withinDays ?? deps.NearExpiryDays();
  const result = NewResult('stock', deps.clock, { asOf: today, withinDays });
  const stock = LoadStock(deps, today);
  const expiring = LoadExpiring(deps, today, withinDays);
  if (stock === null || expiring === null) return MarkUnavailable(result, UnavailableNote('Inventory'));
  return {
    ...result,
    summary: [
      { label: 'Active items', value: stock.length, kind: 'int' },
      { label: 'Low-stock items', value: stock.filter((item) => item.isLow).length, kind: 'int' },
      { label: 'Batches near expiry', value: expiring.filter((batch) => batch.daysToExpiry > 0).length, kind: 'int' },
      { label: 'Expired batches with stock', value: expiring.filter((batch) => batch.daysToExpiry <= 0).length, kind: 'int' },
    ],
    sections: [StockSection(stock), ExpirySection(expiring, withinDays)],
  };
}
