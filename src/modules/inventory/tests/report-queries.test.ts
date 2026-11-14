import { describe, expect, it } from 'vitest';
import type { ReportQueryPort } from '../../../shared/contracts';
import { RegisterReportQueries } from '../reports/report-queries';
import { CreateHarness, InsertBatch, InsertItem, type Harness } from './test-harness';

function Ports(harness: Harness): Map<string, ReportQueryPort> {
  const ports = new Map<string, ReportQueryPort>();
  const reports = {
    Register: (port: ReportQueryPort) => void ports.set(port.name, port),
    List: () => [],
    Find: () => undefined,
  };
  RegisterReportQueries({ db: harness.db, clock: harness.ctx.clock, reports });
  return ports;
}

describe('INV report queries', () => {
  it('registers the documented names under module INV', () => {
    const ports = Ports(CreateHarness());
    expect([...ports.keys()].sort()).toEqual(['inventory.expiringBatches', 'inventory.stockStatus']);
    expect([...ports.values()].every((port) => port.moduleCode === 'INV')).toBe(true);
  });

  it('stock status separates available from on-hand and flags low stock (inactive items excluded)', () => {
    const harness = CreateHarness();
    const lowId = InsertItem(harness, { name: 'SAMPLE Low', reorderLevel: 10 });
    InsertBatch(harness, lowId, 60, 4);
    InsertBatch(harness, lowId, -1, 50);
    const okId = InsertItem(harness, { name: 'SAMPLE Ok', reorderLevel: 10 });
    InsertBatch(harness, okId, 60, 40);
    InsertItem(harness, { name: 'SAMPLE Hidden', isActive: 0 });
    const rows = Ports(harness).get('inventory.stockStatus')?.Execute({}) as Array<Record<string, unknown>>;
    expect(rows.map((row) => row.name)).toEqual(['SAMPLE Low', 'SAMPLE Ok']);
    expect(rows[0]).toMatchObject({ availableQuantity: 4, onHandQuantity: 54, isLow: true });
    expect(rows[1]).toMatchObject({ availableQuantity: 40, isLow: false });
  });

  it('lists batches expiring within the window plus expired ones, with days to expiry', () => {
    const harness = CreateHarness();
    const itemId = InsertItem(harness, { name: 'SAMPLE Exp' });
    InsertBatch(harness, itemId, 10, 5);
    InsertBatch(harness, itemId, 31, 5);
    InsertBatch(harness, itemId, -2, 5);
    const rows = Ports(harness).get('inventory.expiringBatches')?.Execute({ withinDays: 30 }) as Array<{
      daysToExpiry: number;
    }>;
    expect(rows.map((row) => row.daysToExpiry)).toEqual([-2, 10]);
  });

  it('rejects an out-of-range window', () => {
    const query = Ports(CreateHarness()).get('inventory.expiringBatches');
    expect(() => query?.Execute({ withinDays: 0 })).toThrow();
  });
});
