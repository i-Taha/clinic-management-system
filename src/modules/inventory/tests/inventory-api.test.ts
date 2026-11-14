import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { AddLine, CreateHarness, DateOffset, InsertBatch, InsertItem, Line, QuantityOf, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

const pharmacist = (test: request.Test) => test.set('x-test-role', 'pharmacist');
const post = (path: string, body: object) => pharmacist(request(harness.app).post(`/api/v1${path}`).send(body));
const get = (path: string) => pharmacist(request(harness.app).get(`/api/v1${path}`));

const newItem = { sku: 'API-1', name: 'SAMPLE API item', category: 'medicine', unit: 'tablet', reorderLevel: 3 };

describe('items API (US-INV-001)', () => {
  it('POST /inventory/items creates (201), GET lists with pagination meta, GET :id returns it', async () => {
    const created = await post('/inventory/items', newItem);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ success: true, error: null, data: { sku: 'API-1', isActive: true } });
    const list = await get('/inventory/items?pageSize=10');
    expect(list.body.meta).toMatchObject({ page: 1, pageSize: 10, total: 1 });
    const one = await get(`/inventory/items/${created.body.data.id}`);
    expect(one.body.data.name).toBe('SAMPLE API item');
  });

  it('returns 400 with fieldErrors for invalid and unknown fields (strict schemas)', async () => {
    const bad = await post('/inventory/items', { ...newItem, reorderLevel: -1, extra: true, sku: '' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(bad.body.error.fieldErrors)).toEqual(expect.arrayContaining(['sku', 'reorderLevel']));
    expect((await get('/inventory/items?unknown=1')).status).toBe(400);
    expect((await get('/inventory/items?pageSize=101')).status).toBe(400);
  });

  it('returns 409 DUPLICATE_SKU and 404 for unknown ids; 400 for a malformed id', async () => {
    await post('/inventory/items', newItem);
    expect((await post('/inventory/items', newItem)).body.error.code).toBe('DUPLICATE_SKU');
    expect((await get('/inventory/items/00000000-0000-4000-8000-0000000000ff')).status).toBe(404);
    expect((await get('/inventory/items/not-a-uuid')).status).toBe(400);
  });

  it('PATCH deactivates an item and keeps it readable', async () => {
    const id = (await post('/inventory/items', newItem)).body.data.id;
    const patched = await pharmacist(request(harness.app).patch(`/api/v1/inventory/items/${id}`).send({ isActive: false }));
    expect(patched.body.data.isActive).toBe(false);
    expect((await pharmacist(request(harness.app).patch(`/api/v1/inventory/items/${id}`).send({}))).status).toBe(400);
  });
});

describe('batches, stock-in, adjustment and movements API (US-INV-002/003)', () => {
  it('receives a batch, rejects an expired date, adjusts with a reason and lists the ledger', async () => {
    const itemId = InsertItem(harness);
    const ok = await post(`/inventory/items/${itemId}/batches`, { batchNumber: 'B1', expiryDate: DateOffset(120), quantity: 12 });
    expect(ok.status).toBe(201);
    expect(ok.body.data).toMatchObject({ quantityOnHand: 12, status: 'ok' });

    const expired = await post(`/inventory/items/${itemId}/batches`, { batchNumber: 'B2', expiryDate: DateOffset(0), quantity: 1 });
    expect(expired.status).toBe(400);
    expect(expired.body.error.fieldErrors.expiryDate).toBeDefined();

    const batchId = ok.body.data.id as string;
    expect((await post('/inventory/stock/adjust', { batchId, quantityDelta: -2 })).status).toBe(400);
    const adjusted = await post('/inventory/stock/adjust', { batchId, quantityDelta: -2, reason: 'Breakage' });
    expect(adjusted.body.data.quantityOnHand).toBe(10);
    const tooMuch = await post('/inventory/stock/adjust', { batchId, quantityDelta: -11, reason: 'Oops' });
    expect(tooMuch.status).toBe(422);

    const batches = await get(`/inventory/items/${itemId}/batches`);
    expect(batches.body.data).toHaveLength(1);
    const movements = await get(`/inventory/movements?itemId=${itemId}`);
    expect(movements.body.meta.total).toBe(2);
    expect(movements.body.data[0]).toMatchObject({ movementType: 'adjust', reason: 'Breakage' });
    expect((await get('/inventory/items/00000000-0000-4000-8000-0000000000ff/batches')).status).toBe(404);
    expect((await get('/inventory/movements?from=2026-13-01')).status).toBe(400);
  });
});

describe('dispensations API (US-INV-004)', () => {
  function Prepare(stock = 10) {
    const itemId = InsertItem(harness);
    const batchId = InsertBatch(harness, itemId, 60, stock);
    AddLine(harness, Line({ lineId: 'line-api', itemId, quantity: 10 }));
    return { itemId, batchId };
  }

  it('POST /dispensations dispenses (201) and a replay with the same Idempotency-Key answers 200', async () => {
    const { batchId } = Prepare();
    const send = () =>
      post('/dispensations', { prescriptionLineId: 'line-api', quantity: 4 }).set('Idempotency-Key', 'api-key-0001');
    const first = await send();
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({ totalQuantity: 4, replayed: false });
    const second = await send();
    expect(second.status).toBe(200);
    expect(second.body.data.replayed).toBe(true);
    expect(QuantityOf(harness, batchId)).toBe(6);
  });

  it('accepts the idempotency key in the body when the client cannot set headers', async () => {
    const { batchId } = Prepare();
    const send = () => post('/dispensations', { prescriptionLineId: 'line-api', quantity: 2, idempotencyKey: 'body-key-0001' });
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(200);
    expect(QuantityOf(harness, batchId)).toBe(8);
    expect((await post('/dispensations', { prescriptionLineId: 'line-api', quantity: 2, idempotencyKey: 'x' })).status).toBe(400);
  });

  it('maps stock refusals to 409 EXPIRED_STOCK / INSUFFICIENT_STOCK and a missing line to 422', async () => {
    const { itemId } = Prepare(2);
    expect((await post('/dispensations', { prescriptionLineId: 'line-api', quantity: 3 })).body.error.code).toBe('INSUFFICIENT_STOCK');
    const expiredItem = InsertItem(harness);
    InsertBatch(harness, expiredItem, -1, 9);
    AddLine(harness, Line({ lineId: 'line-exp', itemId: expiredItem }));
    const blocked = await post('/dispensations', { prescriptionLineId: 'line-exp', quantity: 1 });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('EXPIRED_STOCK');
    expect((await post('/dispensations', { prescriptionLineId: 'ghost', quantity: 1 })).status).toBe(422);
    expect(itemId).toBeDefined();
  });

  it('validates the body and the Idempotency-Key header', async () => {
    Prepare();
    expect((await post('/dispensations', { prescriptionLineId: 'line-api', quantity: 0 })).status).toBe(400);
    expect((await post('/dispensations', { prescriptionLineId: 'line-api', quantity: 1, extra: 1 })).status).toBe(400);
    const badKey = await post('/dispensations', { prescriptionLineId: 'line-api', quantity: 1 }).set('Idempotency-Key', 'short');
    expect(badKey.status).toBe(400);
    expect(badKey.body.error.fieldErrors['Idempotency-Key']).toBeDefined();
  });

  it('GET /dispensations/worklist returns the empty state when RX is not available and lines when it is', async () => {
    const empty = await get('/dispensations/worklist');
    expect(empty.body.data).toEqual({ available: false, lines: [] });
    const { itemId } = Prepare();
    harness.prescriptionReaderExtra.list = () => [Line({ lineId: 'line-api', itemId })];
    harness.module.api.GetItem(itemId);
    harness.audit.length = 0;
    // a new request is served from the cache until the event arrives
    harness.module.subscriptions?.[0]?.handler({ prescriptionId: 'rx-1', patientId: 'p' } as never);
    const filled = await get('/dispensations/worklist');
    expect(filled.body.data.available).toBe(true);
    expect(filled.body.data.lines).toHaveLength(1);
    expect(harness.audit.map((event) => event.action)).toContain('inventory.worklist.read');
  });
});

describe('alerts API (US-INV-005)', () => {
  it('GET /inventory/alerts returns the three lists and publishes the events', async () => {
    const itemId = InsertItem(harness, { reorderLevel: 20 });
    InsertBatch(harness, itemId, 7, 5);
    InsertBatch(harness, itemId, -4, 3);
    const response = await get('/inventory/alerts');
    expect(response.body.data.lowStock).toHaveLength(1);
    expect(response.body.data.nearExpiry).toHaveLength(1);
    expect(response.body.data.expired).toHaveLength(1);
    expect(harness.events.map((event) => event.name).sort()).toEqual(['StockLow', 'StockNearExpiry']);
  });
});
