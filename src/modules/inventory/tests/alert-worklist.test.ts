import { beforeEach, describe, expect, it } from 'vitest';
import { BuildSubscriptions } from '../events/inventory-subscriptions';
import { BuildServices, type InventoryServices } from '../service/build-services';
import { ClassifyBatch } from '../service/batch-service';
import { DaysBetween, NearExpiryDays } from '../service/inventory-deps';
import { AddLine, CreateHarness, InsertBatch, InsertItem, Line, PHARMACIST_ACTOR, type Harness } from './test-harness';

let harness: Harness;
let services: InventoryServices;

beforeEach(() => {
  harness = CreateHarness();
  services = BuildServices(harness.ctx);
});

describe('AlertService (US-INV-005)', () => {
  it('lists an item at or below its reorder level and not above it (TC-INV-016, TC-INV-018)', () => {
    const atLevel = InsertItem(harness, { reorderLevel: 10, name: 'At level' });
    InsertBatch(harness, atLevel, 200, 10);
    const above = InsertItem(harness, { reorderLevel: 10, name: 'Above' });
    InsertBatch(harness, above, 200, 11);
    const alerts = services.alerts.GetAlerts();
    expect(alerts.lowStock.map((alert) => alert.itemId)).toEqual([atLevel]);
    expect(alerts.lowStock[0]).toMatchObject({ reorderLevel: 10, availableQuantity: 10 });
  });

  it('counts only non-expired stock toward the level and ignores inactive items', () => {
    const item = InsertItem(harness, { reorderLevel: 10 });
    InsertBatch(harness, item, -2, 500);
    InsertBatch(harness, item, 200, 11);
    expect(services.alerts.GetAlerts().lowStock).toEqual([]);
    InsertBatch(harness, InsertItem(harness, { reorderLevel: 10, isActive: 0 }), 200, 1);
    expect(services.alerts.GetAlerts().lowStock).toEqual([]);
  });

  it('flags batches within the default 30-day window, expired ones separately (TC-INV-017)', () => {
    const item = InsertItem(harness);
    const near = InsertBatch(harness, item, 30, 5);
    InsertBatch(harness, item, 31, 5);
    const expired = InsertBatch(harness, item, 0, 2);
    InsertBatch(harness, item, -9, 0);
    const alerts = services.alerts.GetAlerts();
    expect(alerts.nearExpiryDays).toBe(30);
    expect(alerts.nearExpiry.map((alert) => alert.batchId)).toEqual([near]);
    expect(alerts.nearExpiry[0]).toMatchObject({ daysToExpiry: 30, quantityOnHand: 5 });
    expect(alerts.expired.map((alert) => alert.batchId)).toEqual([expired]);
  });

  it('shows an empty result when nothing needs attention (AC-INV-005-3)', () => {
    const item = InsertItem(harness, { reorderLevel: 1 });
    InsertBatch(harness, item, 300, 50);
    expect(services.alerts.GetAlerts()).toEqual({ lowStock: [], nearExpiry: [], expired: [], nearExpiryDays: 30 });
  });

  it('uses the near-expiry window from settings and falls back to 30 for invalid values', () => {
    harness.settings.set('inventory.nearExpiryDays', 10);
    expect(NearExpiryDays(harness.ctx)).toBe(10);
    const item = InsertItem(harness);
    InsertBatch(harness, item, 15, 5);
    expect(services.alerts.GetAlerts().nearExpiry).toEqual([]);
    harness.settings.set('inventory.nearExpiryDays', 60);
    expect(services.alerts.GetAlerts().nearExpiry).toHaveLength(1);
    for (const bad of [0, -3, 1.5, 4000]) {
      harness.settings.set('inventory.nearExpiryDays', bad);
      expect(NearExpiryDays(harness.ctx)).toBe(30);
    }
  });

  it('falls back to 30 when the settings port throws', () => {
    (harness.ctx.ports.settings as { GetSettingOr: unknown }).GetSettingOr = () => {
      throw new Error('settings down');
    };
    expect(NearExpiryDays(harness.ctx)).toBe(30);
    expect(harness.warnings).toHaveLength(1);
  });

  it('publishes StockLow / StockNearExpiry once per condition and again after the condition clears', () => {
    const item = InsertItem(harness, { reorderLevel: 10 });
    const batch = InsertBatch(harness, item, 5, 4);
    services.alerts.Refresh();
    services.alerts.Refresh();
    expect(harness.events.map((event) => event.name)).toEqual(['StockLow', 'StockNearExpiry']);
    expect(harness.events[1]?.payload).toEqual({ itemId: item, batchId: batch });
    harness.db.prepare('UPDATE inventory_batches SET quantity_on_hand = 100, expiry_date = ? WHERE id = ?').run('2999-01-01', batch);
    services.alerts.Refresh();
    harness.db.prepare('UPDATE inventory_batches SET quantity_on_hand = 1 WHERE id = ?').run(batch);
    services.alerts.Refresh();
    expect(harness.events.filter((event) => event.name === 'StockLow')).toHaveLength(2);
  });

  it('classifies batch status at the boundaries (TC-INV-006)', () => {
    expect(ClassifyBatch('2026-11-14', '2026-11-14', 30)).toBe('expired');
    expect(ClassifyBatch('2026-11-15', '2026-11-14', 30)).toBe('near_expiry');
    expect(ClassifyBatch('2026-12-14', '2026-11-14', 30)).toBe('near_expiry');
    expect(ClassifyBatch('2026-12-15', '2026-11-14', 30)).toBe('ok');
    expect(DaysBetween('2026-11-14', '2026-11-13')).toBe(-1);
  });
});

describe('WorklistService and the PrescriptionIssued subscription', () => {
  it('reports "not available" when RX cannot list issued prescriptions (empty state)', () => {
    expect(services.worklist.Get(PHARMACIST_ACTOR)).toEqual({ available: false, lines: [] });
    expect(harness.audit.at(-1)?.action).toBe('inventory.worklist.read');
  });

  it('lists dispensable lines with stock information and hides fully dispensed ones', () => {
    const item = InsertItem(harness, { name: 'SAMPLE Item' });
    InsertBatch(harness, item, 90, 12);
    harness.prescriptionReaderExtra.list = () => [
      Line({ lineId: 'a', itemId: item, quantity: 5, dispensedQuantity: 2 }),
      Line({ lineId: 'b', itemId: item, quantity: 5, dispensedQuantity: 5 }),
      Line({ lineId: 'c', itemId: null, quantity: 1 }),
      Line({ lineId: 'd', itemId: item, prescriptionStatus: 'cancelled' }),
    ];
    const view = services.worklist.Get(PHARMACIST_ACTOR);
    expect(view.available).toBe(true);
    expect(view.lines.map((line) => line.lineId)).toEqual(['a', 'c']);
    expect(view.lines[0]).toMatchObject({ itemName: 'SAMPLE Item', availableQuantity: 12, remainingQuantity: 3 });
    expect(view.lines[1]).toMatchObject({ itemName: null, availableQuantity: null });
  });

  it('treats a failing RX as unavailable instead of failing the request', () => {
    harness.prescriptionReaderExtra.list = null;
    expect(services.worklist.Get(PHARMACIST_ACTOR).available).toBe(false);
    expect(harness.warnings).toContain('inventory: prescriptions unavailable for worklist');
  });

  it('treats a prescription port without a listing method as unavailable', () => {
    (harness.ctx.ports as { prescriptionReader: unknown }).prescriptionReader = {
      GetPrescriptionLineForDispense: () => null,
    };
    expect(services.worklist.Get(PHARMACIST_ACTOR)).toEqual({ available: false, lines: [] });
  });

  it('caches briefly and refreshes on the PrescriptionIssued event (idempotent handler)', () => {
    let calls = 0;
    harness.prescriptionReaderExtra.list = () => {
      calls += 1;
      return [];
    };
    const [subscription] = BuildSubscriptions(harness.ctx, services.worklist);
    services.worklist.Get(PHARMACIST_ACTOR);
    services.worklist.Get(PHARMACIST_ACTOR);
    expect(calls).toBe(1);
    expect(subscription?.event).toBe('PrescriptionIssued');
    const handler = subscription?.handler as (payload: { prescriptionId: string; patientId: string }) => void;
    handler({ prescriptionId: 'rx-9', patientId: 'p' });
    handler({ prescriptionId: 'rx-9', patientId: 'p' });
    services.worklist.Get(PHARMACIST_ACTOR);
    expect(calls).toBe(2);
  });

  it('a dispense invalidates the cache', () => {
    const item = InsertItem(harness);
    InsertBatch(harness, item, 90, 12);
    AddLine(harness, Line({ lineId: 'a', itemId: item, quantity: 5 }));
    let calls = 0;
    harness.prescriptionReaderExtra.list = () => {
      calls += 1;
      return [];
    };
    services.worklist.Get(PHARMACIST_ACTOR);
    services.dispense.Dispense(PHARMACIST_ACTOR, { prescriptionLineId: 'a', quantity: 1 });
    services.worklist.Get(PHARMACIST_ACTOR);
    expect(calls).toBe(2);
  });
});
