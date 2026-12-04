import { beforeEach, describe, expect, it } from 'vitest';
import { AddService, Call, CreateDraft, CreateHarness, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

const SERVICE = { code: 'cons-gen', name: 'General consultation', priceCents: 5000, taxApplicable: false };

describe('US-BIL-001 service and price catalogue', () => {
  it('AC-BIL-001-1: admin adds a service; code is normalised, price stored in cents, audited', async () => {
    const response = await Call(harness, 'admin', 'post', '/services', SERVICE);
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ code: 'CONS-GEN', priceCents: 5000, isActive: true, taxApplicable: false });
    expect(harness.audit.map((event) => event.action)).toContain('billing.service.create');
  });

  it('accepts price 0 and the maximum, rejects maximum + 1 and negative (AC-BIL-001-2, TC-BIL-003)', async () => {
    expect((await Call(harness, 'admin', 'post', '/services', { ...SERVICE, code: 'FREE', priceCents: 0 })).status).toBe(201);
    expect((await Call(harness, 'admin', 'post', '/services', { ...SERVICE, code: 'MAX', priceCents: 100_000_000 })).status).toBe(201);
    for (const [code, price] of [['OVER', 100_000_001], ['NEG', -1], ['FRAC', 10.5]] as const) {
      const response = await Call(harness, 'admin', 'post', '/services', { ...SERVICE, code, priceCents: price });
      expect(response.status).toBe(400);
      expect(response.body.error.fieldErrors.priceCents).toBeDefined();
    }
  });

  it('AC-BIL-001-3: duplicate code is rejected with 409', async () => {
    await Call(harness, 'admin', 'post', '/services', SERVICE);
    const second = await Call(harness, 'admin', 'post', '/services', { ...SERVICE, code: 'CONS-GEN' });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('DUPLICATE_SERVICE_CODE');
  });

  it('rejects unknown fields and card-number-like text in the name (strict validation)', async () => {
    expect((await Call(harness, 'admin', 'post', '/services', { ...SERVICE, extra: 1 })).status).toBe(400);
    const response = await Call(harness, 'admin', 'post', '/services', { ...SERVICE, code: 'PAN', name: 'Card 4242 4242 4242 4242' });
    expect(response.status).toBe(400);
    expect(response.body.error.fieldErrors.name).toBeDefined();
  });

  it('AC-BIL-001-4: deactivating a service leaves existing invoice lines unchanged and blocks new use (TC-BIL-026)', async () => {
    const created = (await Call(harness, 'admin', 'post', '/services', SERVICE)).body.data;
    const invoice = await Call(harness, 'clerk', 'post', '/invoices', {
      patientId: '30000000-0000-4000-8000-000000000001',
      lines: [{ serviceId: created.id, quantity: 2 }],
    });
    expect(invoice.body.data.subtotalCents).toBe(10_000);
    const off = await Call(harness, 'admin', 'patch', `/services/${created.id}`, { isActive: false, priceCents: 9999 });
    expect(off.body.data).toMatchObject({ isActive: false, priceCents: 9999 });
    const after = await Call(harness, 'clerk', 'get', `/invoices/${invoice.body.data.id}`);
    expect(after.body.data.lines[0]).toMatchObject({ unitPriceCents: 5000, lineTotalCents: 10_000, description: 'General consultation' });
    expect(after.body.data.subtotalCents).toBe(10_000);
    const reuse = await Call(harness, 'clerk', 'post', '/invoices', {
      patientId: '30000000-0000-4000-8000-000000000001',
      lines: [{ serviceId: created.id, quantity: 1 }],
    });
    expect(reuse.status).toBe(400);
    expect(reuse.body.error.fieldErrors['lines.0.serviceId']).toBeDefined();
  });

  it('lists with search and the active filter, gets one, 404 for unknown', async () => {
    const active = AddService(harness, 100);
    const inactive = AddService(harness, 200, false, false);
    const all = await Call(harness, 'clerk', 'get', '/services');
    expect(all.body.data.map((row: { id: string }) => row.id)).toEqual(expect.arrayContaining([active, inactive]));
    expect(all.body.meta.total).toBe(2);
    const onlyActive = await Call(harness, 'clerk', 'get', '/services?active=true');
    expect(onlyActive.body.data.map((row: { id: string }) => row.id)).toEqual([active]);
    expect((await Call(harness, 'clerk', 'get', '/services?q=T-1')).body.data.length).toBeGreaterThan(0);
    expect((await Call(harness, 'clerk', 'get', '/services?q=%25')).body.data).toEqual([]);
    expect((await Call(harness, 'clerk', 'get', `/services/${active}`)).body.data.id).toBe(active);
    expect((await Call(harness, 'clerk', 'get', '/services/99999999-0000-4000-8000-000000000999')).status).toBe(404);
    expect((await Call(harness, 'admin', 'patch', '/services/99999999-0000-4000-8000-000000000999', { name: 'x' })).status).toBe(404);
  });

  it('an empty update is rejected', async () => {
    const id = AddService(harness, 100);
    expect((await Call(harness, 'admin', 'patch', `/services/${id}`, {})).status).toBe(400);
  });

  it('TC-BIL-005: a clerk can read but not change prices; a nurse cannot read', async () => {
    const id = AddService(harness, 100);
    expect((await Call(harness, 'clerk', 'patch', `/services/${id}`, { priceCents: 1 })).status).toBe(403);
    expect((await Call(harness, 'clerk', 'post', '/services', SERVICE)).status).toBe(403);
    expect((await Call(harness, 'nurse', 'get', '/services')).status).toBe(403);
  });

  it('reads of the catalogue are audited', async () => {
    await Call(harness, 'clerk', 'get', '/services');
    expect(harness.audit.at(-1)).toMatchObject({ action: 'billing.service.list', outcome: 'success' });
  });

  it('keeps the draft helper usable (sanity)', async () => {
    expect(await CreateDraft(harness, [[100, 1]])).toMatch(/^[0-9a-f-]{36}$/);
  });
});
