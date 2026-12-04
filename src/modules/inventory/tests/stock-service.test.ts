import { beforeEach, describe, expect, it } from 'vitest';
import { BuildServices, type InventoryServices } from '../service/build-services';
import { AdjustStockSchema, ReceiveBatchSchema } from '../validation/stock-schemas';
import {
  Count,
  CreateHarness,
  DateOffset,
  InsertBatch,
  InsertItem,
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

const receive = (overrides: object = {}) =>
  ReceiveBatchSchema.parse({ batchNumber: 'LOT-A', expiryDate: DateOffset(90), quantity: 20, ...overrides });

describe('StockService.ReceiveStock (US-INV-002, US-INV-003)', () => {
  it('creates a batch, an "in" movement and an audit row (TC-INV-004, TC-INV-007)', () => {
    const batch = services.stock.ReceiveStock(PHARMACIST_ACTOR, itemId, receive({ unitCostCents: 125 }));
    expect(batch).toMatchObject({ quantityOnHand: 20, status: 'ok', unitCostCents: 125, batchNumber: 'LOT-A' });
    expect(Movements(harness)).toEqual([
      expect.objectContaining({ movementType: 'in', quantityDelta: 20, performedBy: PHARMACIST_ACTOR.userId }),
    ]);
    expect(harness.audit.map((event) => event.action)).toEqual(['inventory.stock.in']);
  });

  it('rejects an expiry date in the past (TC-INV-005) and today (boundary, AC-INV-002-3) (TC-INV-006)', () => {
    for (const days of [-1, 0]) {
      expect(() => services.stock.ReceiveStock(PHARMACIST_ACTOR, itemId, receive({ expiryDate: DateOffset(days) }))).toThrowError(
        expect.objectContaining({ status: 400, fieldErrors: { expiryDate: [expect.stringContaining('expired')] } }),
      );
    }
    expect(Count(harness, 'inventory_batches')).toBe(0);
  });

  it('accepts tomorrow as the earliest valid expiry (boundary)', () => {
    const batch = services.stock.ReceiveStock(PHARMACIST_ACTOR, itemId, receive({ expiryDate: DateOffset(1) }));
    expect(batch.status).toBe('near_expiry');
    expect(batch.daysToExpiry).toBe(1);
  });

  it('tops up an existing batch of the same number and expiry, but not with a different expiry', () => {
    const first = services.stock.ReceiveStock(PHARMACIST_ACTOR, itemId, receive());
    const second = services.stock.ReceiveStock(PHARMACIST_ACTOR, itemId, receive({ quantity: 5 }));
    expect(second.id).toBe(first.id);
    expect(second.quantityOnHand).toBe(25);
    expect(Count(harness, 'stock_movements')).toBe(2);
    expect(() => services.stock.ReceiveStock(PHARMACIST_ACTOR, itemId, receive({ expiryDate: DateOffset(200) }))).toThrowError(
      expect.objectContaining({ status: 409, code: 'BATCH_EXPIRY_MISMATCH' }),
    );
  });

  it('rejects unknown and inactive items', () => {
    expect(() => services.stock.ReceiveStock(PHARMACIST_ACTOR, 'nope', receive())).toThrowError(
      expect.objectContaining({ status: 404 }),
    );
    const inactive = InsertItem(harness, { isActive: 0 });
    expect(() => services.stock.ReceiveStock(PHARMACIST_ACTOR, inactive, receive())).toThrowError(
      expect.objectContaining({ status: 422 }),
    );
  });

  it('validates quantity, date and cost shape', () => {
    expect(ReceiveBatchSchema.safeParse({ batchNumber: 'x', expiryDate: DateOffset(5), quantity: 0 }).success).toBe(false);
    expect(ReceiveBatchSchema.safeParse({ batchNumber: 'x', expiryDate: '2026-02-30', quantity: 1 }).success).toBe(false);
    expect(ReceiveBatchSchema.safeParse({ batchNumber: 'x', expiryDate: DateOffset(5), quantity: 1, unitCostCents: -1 }).success).toBe(false);
    expect(ReceiveBatchSchema.safeParse({ batchNumber: 'x', expiryDate: DateOffset(5), quantity: 1.5 }).success).toBe(false);
  });
});

describe('StockService.AdjustStock (US-INV-003)', () => {
  it('records the adjustment with reason, user and time in the ledger (TC-INV-008)', () => {
    const batchId = InsertBatch(harness, itemId, 60, 10);
    const batch = services.stock.AdjustStock(PHARMACIST_ACTOR, {
      batchId,
      quantityDelta: -3,
      reason: 'Damaged in storage',
    });
    expect(batch.quantityOnHand).toBe(7);
    expect(Movements(harness)).toEqual([
      expect.objectContaining({ movementType: 'adjust', quantityDelta: -3, reason: 'Damaged in storage', performedBy: PHARMACIST_ACTOR.userId }),
    ]);
    expect(harness.audit.at(-1)?.action).toBe('inventory.stock.adjust');
  });

  it('allows a positive correction and writing off an expired batch', () => {
    const expired = InsertBatch(harness, itemId, -10, 4);
    expect(services.stock.AdjustStock(PHARMACIST_ACTOR, { batchId: expired, quantityDelta: -4, reason: 'Expired write-off' }).quantityOnHand).toBe(0);
    const live = InsertBatch(harness, itemId, 60, 1);
    expect(services.stock.AdjustStock(PHARMACIST_ACTOR, { batchId: live, quantityDelta: 9, reason: 'Count correction' }).quantityOnHand).toBe(10);
  });

  it('rejects an adjustment that would make stock negative and leaves no trace (TC-INV-009)', () => {
    const batchId = InsertBatch(harness, itemId, 60, 2);
    expect(() => services.stock.AdjustStock(PHARMACIST_ACTOR, { batchId, quantityDelta: -3, reason: 'x' })).toThrowError(
      expect.objectContaining({ status: 422, code: 'BUSINESS_RULE_VIOLATION' }),
    );
    expect(QuantityOf(harness, batchId)).toBe(2);
    expect(Count(harness, 'stock_movements')).toBe(0);
    expect(harness.audit).toHaveLength(0);
  });

  it('exact write-down to zero is allowed (boundary)', () => {
    const batchId = InsertBatch(harness, itemId, 60, 2);
    expect(services.stock.AdjustStock(PHARMACIST_ACTOR, { batchId, quantityDelta: -2, reason: 'Lost' }).quantityOnHand).toBe(0);
  });

  it('requires a reason, a non-zero whole delta and a known batch', () => {
    const batchId = InsertBatch(harness, itemId, 60, 2);
    expect(AdjustStockSchema.safeParse({ batchId, quantityDelta: 1 }).success).toBe(false);
    expect(AdjustStockSchema.safeParse({ batchId, quantityDelta: 1, reason: '   ' }).success).toBe(false);
    expect(AdjustStockSchema.safeParse({ batchId, quantityDelta: 0, reason: 'r' }).success).toBe(false);
    expect(AdjustStockSchema.safeParse({ batchId, quantityDelta: 0.5, reason: 'r' }).success).toBe(false);
    expect(() => services.stock.AdjustStock(PHARMACIST_ACTOR, { batchId: 'missing', quantityDelta: 1, reason: 'r' })).toThrowError(
      expect.objectContaining({ status: 404 }),
    );
  });

  it('the ledger is append-only by design: the database rejects an adjustment row without a reason', () => {
    const batchId = InsertBatch(harness, itemId, 60, 2);
    expect(() =>
      harness.db
        .prepare(
          `INSERT INTO stock_movements (id, item_id, batch_id, movement_type, quantity_delta, performed_by, occurred_at)
           VALUES ('m1', ?, ?, 'adjust', -1, ?, 'now')`,
        )
        .run(itemId, batchId, PHARMACIST_ACTOR.userId),
    ).toThrow();
  });

  it('lists movements newest first with item and date filters', () => {
    const batchId = InsertBatch(harness, itemId, 60, 10);
    services.stock.AdjustStock(PHARMACIST_ACTOR, { batchId, quantityDelta: -1, reason: 'a' });
    services.stock.AdjustStock(PHARMACIST_ACTOR, { batchId, quantityDelta: -2, reason: 'b' });
    const today = DateOffset(0);
    const all = services.stock.ListMovements({ page: 1, pageSize: 25, itemId, from: today, to: today });
    expect(all.total).toBe(2);
    expect(all.rows.map((row) => row.reason).sort()).toEqual(['a', 'b']);
    expect(services.stock.ListMovements({ page: 1, pageSize: 25, to: DateOffset(-1) }).total).toBe(0);
    expect(services.stock.ListMovements({ page: 1, pageSize: 25, from: DateOffset(1) }).total).toBe(0);
  });
});

describe('StockService.PickBatches (FEFO, BR-INV-02)', () => {
  it('picks the earliest-expiry batch first (TC-INV-010)', () => {
    const late = InsertBatch(harness, itemId, 200, 50);
    const early = InsertBatch(harness, itemId, 40, 50);
    const picks = services.stock.PickBatches(itemId, 5);
    expect(picks.map((pick) => [pick.batch.id, pick.quantity])).toEqual([[early, 5]]);
    expect(late).not.toBe(early);
  });

  it('splits across batches in expiry order and skips expired and empty batches', () => {
    InsertBatch(harness, itemId, -3, 100);
    InsertBatch(harness, itemId, 0, 100);
    InsertBatch(harness, itemId, 20, 0);
    const a = InsertBatch(harness, itemId, 30, 4);
    const b = InsertBatch(harness, itemId, 60, 10);
    const picks = services.stock.PickBatches(itemId, 9);
    expect(picks.map((pick) => [pick.batch.id, pick.quantity])).toEqual([[a, 4], [b, 5]]);
  });

  it('blocks with EXPIRED_STOCK when only expired stock remains (TC-INV-011, G-10)', () => {
    InsertBatch(harness, itemId, -1, 10);
    InsertBatch(harness, itemId, 0, 10);
    expect(() => services.stock.PickBatches(itemId, 1)).toThrowError(
      expect.objectContaining({ status: 409, code: 'EXPIRED_STOCK' }),
    );
  });

  it('blocks with INSUFFICIENT_STOCK and reports what is available (TC-INV-012)', () => {
    InsertBatch(harness, itemId, 30, 4);
    InsertBatch(harness, itemId, -3, 100);
    expect(() => services.stock.PickBatches(itemId, 5)).toThrowError(
      expect.objectContaining({ status: 409, code: 'INSUFFICIENT_STOCK', message: expect.stringContaining('4 available') }),
    );
  });

  it('allows taking exactly the remaining quantity (TC-INV-014)', () => {
    InsertBatch(harness, itemId, 30, 4);
    expect(services.stock.PickBatches(itemId, 4)).toHaveLength(1);
  });

  it('validates an explicitly chosen batch: item match, not expired, enough stock', () => {
    const own = InsertBatch(harness, itemId, 30, 4);
    const expired = InsertBatch(harness, itemId, 0, 4);
    const otherItem = InsertItem(harness);
    const foreign = InsertBatch(harness, otherItem, 30, 4);
    expect(services.stock.PickBatches(itemId, 2, own)[0]?.quantity).toBe(2);
    expect(() => services.stock.PickBatches(itemId, 2, expired)).toThrowError(expect.objectContaining({ code: 'EXPIRED_STOCK' }));
    expect(() => services.stock.PickBatches(itemId, 5, own)).toThrowError(expect.objectContaining({ code: 'INSUFFICIENT_STOCK' }));
    expect(() => services.stock.PickBatches(itemId, 1, foreign)).toThrowError(expect.objectContaining({ status: 400 }));
    expect(() => services.stock.PickBatches(itemId, 1, 'missing')).toThrowError(expect.objectContaining({ status: 400 }));
  });
});
