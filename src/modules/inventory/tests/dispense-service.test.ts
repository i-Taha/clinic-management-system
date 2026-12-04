import { beforeEach, describe, expect, it } from 'vitest';
import { BuildServices, type InventoryServices } from '../service/build-services';
import { DeriveDispensationId } from '../service/dispense-service';
import {
  AddLine,
  Count,
  CreateHarness,
  InsertBatch,
  InsertItem,
  Line,
  Movements,
  PHARMACIST_ACTOR,
  QuantityOf,
  type Harness,
} from './test-harness';

let harness: Harness;
let services: InventoryServices;
let itemId: string;

beforeEach(() => {
  harness = CreateHarness();
  services = BuildServices(harness.ctx);
  itemId = InsertItem(harness, { reorderLevel: 0 });
});

function Setup(overrides: Partial<Parameters<typeof Line>[0]> = {}): string {
  const lineId = 'line-1';
  AddLine(harness, Line({ lineId, itemId, quantity: 10, ...overrides }));
  return lineId;
}

const dispense = (lineId: string, quantity: number, extra: object = {}, key?: string) =>
  services.dispense.Dispense(PHARMACIST_ACTOR, { prescriptionLineId: lineId, quantity, ...extra }, key);

describe('DispenseService (US-INV-004)', () => {
  it('dispenses FEFO in one transaction: movement, dispensation, decrement, RX callback, audit, event (TC-INV-010)', () => {
    const early = InsertBatch(harness, itemId, 40, 8);
    const late = InsertBatch(harness, itemId, 200, 8);
    const lineId = Setup();
    const result = dispense(lineId, 5);

    expect(result).toMatchObject({ totalQuantity: 5, replayed: false });
    expect(result.dispensations).toHaveLength(1);
    expect(result.dispensations[0]).toMatchObject({ batchId: early, quantity: 5, prescriptionLineId: lineId });
    expect(QuantityOf(harness, early)).toBe(3);
    expect(QuantityOf(harness, late)).toBe(8);
    expect(Movements(harness)).toEqual([
      expect.objectContaining({ movementType: 'dispense', quantityDelta: -5, refType: 'prescription_line', refId: lineId, reason: null }),
    ]);
    expect(harness.callbackCalls).toEqual([{ lineId, quantity: 5 }]);
    expect(harness.audit.map((event) => [event.action, event.outcome])).toEqual([['inventory.dispense', 'success']]);
    expect(JSON.stringify(harness.audit)).not.toContain('patient-1');
    expect(harness.events).toEqual([
      { name: 'DispensationRecorded', payload: { dispensationId: result.dispensations[0]?.id, prescriptionLineId: lineId, quantity: 5 } },
    ]);
  });

  it('splits across batches, one dispensation per batch, callback once with the total', () => {
    const a = InsertBatch(harness, itemId, 40, 3);
    const b = InsertBatch(harness, itemId, 80, 10);
    const lineId = Setup();
    const result = dispense(lineId, 7);
    expect(result.dispensations.map((row) => [row.batchId, row.quantity])).toEqual([[a, 3], [b, 4]]);
    expect(harness.callbackCalls).toEqual([{ lineId, quantity: 7 }]);
    expect(Count(harness, 'stock_movements')).toBe(2);
  });

  it('dispensing the exact remaining stock leaves 0, not negative (TC-INV-014)', () => {
    const batch = InsertBatch(harness, itemId, 40, 10);
    dispense(Setup(), 10);
    expect(QuantityOf(harness, batch)).toBe(0);
  });

  it('rejects a missing prescription line (TC-INV-013, BR-INV-03)', () => {
    InsertBatch(harness, itemId, 40, 10);
    expect(() => dispense('unknown-line', 1)).toThrowError(expect.objectContaining({ status: 422 }));
    expect(Count(harness, 'dispensations')).toBe(0);
  });

  it.each(['draft', 'cancelled', 'dispensed'] as const)('rejects a prescription in status %s', (status) => {
    InsertBatch(harness, itemId, 40, 10);
    const lineId = Setup({ prescriptionStatus: status });
    expect(() => dispense(lineId, 1)).toThrowError(expect.objectContaining({ status: 409, code: 'INVALID_STATE' }));
  });

  it('accepts a partially dispensed prescription and respects the remaining prescribed quantity (BR-INV-07)', () => {
    InsertBatch(harness, itemId, 40, 50);
    const lineId = Setup({ prescriptionStatus: 'partially_dispensed', quantity: 10, dispensedQuantity: 6 });
    expect(() => dispense(lineId, 5)).toThrowError(expect.objectContaining({ code: 'BUSINESS_RULE_VIOLATION' }));
    expect(dispense(lineId, 4).totalQuantity).toBe(4);
  });

  it('TC-INV-020 a controlled-flagged item (flag set directly in the database) cannot be dispensed (BR-INV-06)', () => {
    const batch = InsertBatch(harness, itemId, 40, 10);
    // The table CHECK (is_controlled = 0) normally makes such a row impossible; switch it off for this statement only
    // so the service guard itself (defence in depth) is exercised.
    expect(() => harness.db.prepare('UPDATE inventory_items SET is_controlled = 1 WHERE id = ?').run(itemId)).toThrow(/CHECK/);
    harness.db.exec('PRAGMA ignore_check_constraints = ON');
    harness.db.prepare('UPDATE inventory_items SET is_controlled = 1 WHERE id = ?').run(itemId);
    harness.db.exec('PRAGMA ignore_check_constraints = OFF');
    const lineId = Setup();
    expect(() => dispense(lineId, 1)).toThrowError(
      expect.objectContaining({ status: 422, message: expect.stringContaining('Controlled items cannot be dispensed') }),
    );
    expect(QuantityOf(harness, batch)).toBe(10);
    expect(Count(harness, 'dispensations')).toBe(0);
    expect(harness.callbackCalls).toEqual([]);
  });

  it('rejects lines without a catalogue item or with an unknown item', () => {
    InsertBatch(harness, itemId, 40, 50);
    expect(() => dispense(Setup({ itemId: null }), 1)).toThrowError(expect.objectContaining({ status: 422 }));
    AddLine(harness, Line({ lineId: 'line-2', itemId: 'no-such-item' }));
    expect(() => dispense('line-2', 1)).toThrowError(expect.objectContaining({ status: 422 }));
  });

  it('blocks expired stock and insufficient stock with 409 and audits the refusal after rollback (TC-INV-011/012)', () => {
    const expired = InsertBatch(harness, itemId, -1, 10);
    const lineId = Setup();
    expect(() => dispense(lineId, 1)).toThrowError(expect.objectContaining({ code: 'EXPIRED_STOCK' }));
    InsertBatch(harness, itemId, 30, 2);
    expect(() => dispense(lineId, 3)).toThrowError(expect.objectContaining({ code: 'INSUFFICIENT_STOCK' }));
    expect(QuantityOf(harness, expired)).toBe(10);
    expect(Count(harness, 'dispensations')).toBe(0);
    expect(harness.callbackCalls).toEqual([]);
    expect(harness.events).toEqual([]);
    expect(harness.audit.map((event) => [event.outcome, event.summary])).toEqual([
      ['failure', 'blocked: EXPIRED_STOCK'],
      ['failure', 'blocked: INSUFFICIENT_STOCK'],
    ]);
  });

  it('an explicitly chosen expired batch is blocked even if other stock exists', () => {
    const expired = InsertBatch(harness, itemId, 0, 10);
    InsertBatch(harness, itemId, 30, 10);
    expect(() => dispense(Setup(), 1, { batchId: expired })).toThrowError(expect.objectContaining({ code: 'EXPIRED_STOCK' }));
  });

  it('the database trigger is a second line of defence against expired stock (G-10)', () => {
    const expired = InsertBatch(harness, itemId, -2, 10);
    AddLine(harness, Line({ lineId: 'line-x', itemId }));
    harness.db
      .prepare(
        `INSERT INTO stock_movements (id, item_id, batch_id, movement_type, quantity_delta, performed_by, occurred_at)
         VALUES ('mv', ?, ?, 'dispense', -1, ?, 'now')`,
      )
      .run(itemId, expired, PHARMACIST_ACTOR.userId);
    expect(() =>
      harness.db
        .prepare(
          `INSERT INTO dispensations (id, prescription_line_id, batch_id, stock_movement_id, quantity, dispensed_by, dispensed_at)
           VALUES ('d1', 'line-x', ?, 'mv', 1, ?, 'now')`,
        )
        .run(expired, PHARMACIST_ACTOR.userId),
    ).toThrow(/expired stock/);
  });

  it('rolls everything back (movement, dispensation, decrement, audit) when the RX callback fails', () => {
    const batch = InsertBatch(harness, itemId, 40, 10);
    const lineId = Setup();
    harness.failCallback.value = true;
    expect(() => dispense(lineId, 4)).toThrowError('RX callback failed');
    expect(QuantityOf(harness, batch)).toBe(10);
    expect(Count(harness, 'stock_movements')).toBe(0);
    expect(Count(harness, 'dispensations')).toBe(0);
    expect(Count(harness, 'fake_audit')).toBe(0);
    expect(harness.events).toEqual([]);
  });

  it('cannot oversell: sequential requests never dispense more than the stock (TC-INV-015)', () => {
    const batch = InsertBatch(harness, itemId, 40, 10);
    AddLine(harness, Line({ lineId: 'l1', itemId, quantity: 8 }));
    AddLine(harness, Line({ lineId: 'l2', itemId, quantity: 8 }));
    dispense('l1', 8);
    expect(() => dispense('l2', 8)).toThrowError(expect.objectContaining({ code: 'INSUFFICIENT_STOCK' }));
    expect(QuantityOf(harness, batch)).toBe(2);
  });

  it('is idempotent per user and key: a replay records nothing new', () => {
    const batch = InsertBatch(harness, itemId, 40, 10);
    const lineId = Setup();
    const first = dispense(lineId, 4, {}, 'key-12345678');
    harness.callbackCalls.length = 0;
    harness.events.length = 0;
    const second = dispense(lineId, 4, {}, 'key-12345678');
    expect(second.replayed).toBe(true);
    expect(second.dispensations.map((row) => row.id)).toEqual(first.dispensations.map((row) => row.id));
    expect(QuantityOf(harness, batch)).toBe(6);
    expect(Count(harness, 'dispensations')).toBe(1);
    expect(harness.callbackCalls).toEqual([]);
    expect(harness.events).toEqual([]);
  });

  it('replays a split dispensation completely, and rejects the same key for a different request', () => {
    InsertBatch(harness, itemId, 40, 3);
    InsertBatch(harness, itemId, 80, 10);
    const lineId = Setup();
    const first = dispense(lineId, 7, {}, 'split-key-1234');
    expect(dispense(lineId, 7, {}, 'split-key-1234').dispensations).toHaveLength(first.dispensations.length);
    expect(() => dispense(lineId, 2, {}, 'split-key-1234')).toThrowError(
      expect.objectContaining({ status: 409, code: 'IDEMPOTENCY_KEY_REUSED' }),
    );
    AddLine(harness, Line({ lineId: 'other', itemId }));
    expect(() => dispense('other', 7, {}, 'split-key-1234')).toThrowError(
      expect.objectContaining({ code: 'IDEMPOTENCY_KEY_REUSED' }),
    );
  });

  it('derives stable ids that differ per user, key and split index', () => {
    const base = DeriveDispensationId('u1', 'k', 0);
    expect(base).toBe(DeriveDispensationId('u1', 'k', 0));
    expect(base).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(new Set([base, DeriveDispensationId('u2', 'k', 0), DeriveDispensationId('u1', 'j', 0), DeriveDispensationId('u1', 'k', 1)]).size).toBe(4);
  });

  it('announces StockLow once when a dispense drops stock to the reorder level', () => {
    const lowItem = InsertItem(harness, { reorderLevel: 5 });
    InsertBatch(harness, lowItem, 40, 8);
    AddLine(harness, Line({ lineId: 'low-line', itemId: lowItem }));
    dispense('low-line', 3);
    dispense('low-line', 1);
    expect(harness.events.filter((event) => event.name === 'StockLow')).toEqual([
      { name: 'StockLow', payload: { itemId: lowItem } },
    ]);
  });
});
