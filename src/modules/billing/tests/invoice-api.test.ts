import { beforeEach, describe, expect, it } from 'vitest';
import {
  AddService,
  Call,
  CreateDraft,
  CreateHarness,
  CreateIssued,
  OPEN_VISIT_ID,
  PATIENT_ID,
  Rows,
  UNKNOWN_ID,
  VISIT_ID,
  type Harness,
} from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

describe('US-BIL-002 create invoice from visit', () => {
  it('AC-BIL-002-1: creates a draft from a completed visit with catalogue lines and numbered INV-', async () => {
    const consultation = AddService(harness, 5000);
    const glucose = AddService(harness, 1500, true);
    const response = await Call(harness, 'clerk', 'post', '/invoices', {
      visitId: VISIT_ID,
      lines: [{ serviceId: consultation, quantity: 1 }, { serviceId: glucose, quantity: 1 }],
    });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      status: 'draft',
      visitId: VISIT_ID,
      patientId: PATIENT_ID,
      invoiceNumber: 'INV-000001',
      subtotalCents: 6500,
      totalCents: 6500,
      balanceCents: 6500,
      patientName: 'Sample, Pat',
    });
    expect(response.body.data.lines).toHaveLength(2);
    expect(harness.audit.map((event) => event.action)).toContain('billing.invoice.create');
  });

  it('AC-BIL-002-2: an open visit is rejected; an unknown visit or patient is 404 (TC-BIL-007)', async () => {
    const open = await Call(harness, 'clerk', 'post', '/invoices', { visitId: OPEN_VISIT_ID });
    expect(open.status).toBe(422);
    expect(open.body.error.rule).toBe('BR-BIL-02');
    expect((await Call(harness, 'clerk', 'post', '/invoices', { visitId: UNKNOWN_ID })).status).toBe(404);
    expect((await Call(harness, 'clerk', 'post', '/invoices', { patientId: UNKNOWN_ID })).status).toBe(404);
  });

  it('AC-BIL-002-3: a second invoice for the same visit is rejected, but a voided one can be replaced', async () => {
    const first = await Call(harness, 'clerk', 'post', '/invoices', { visitId: VISIT_ID });
    expect(first.status).toBe(201);
    const second = await Call(harness, 'clerk', 'post', '/invoices', { visitId: VISIT_ID });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('DUPLICATE_INVOICE');
    await Call(harness, 'clerk', 'post', `/invoices/${first.body.data.id}/void`, { reason: 'Created by mistake' });
    expect((await Call(harness, 'clerk', 'post', '/invoices', { visitId: VISIT_ID })).status).toBe(201);
  });

  it('requires exactly one of visitId or patientId and rejects unknown fields', async () => {
    expect((await Call(harness, 'clerk', 'post', '/invoices', {})).status).toBe(400);
    expect((await Call(harness, 'clerk', 'post', '/invoices', { visitId: VISIT_ID, patientId: PATIENT_ID })).status).toBe(400);
    expect((await Call(harness, 'clerk', 'post', '/invoices', { patientId: PATIENT_ID, status: 'paid' })).status).toBe(400);
  });

  it('answers 503 when VIS or PAT is unavailable instead of failing hard', async () => {
    harness.failVisits.value = true;
    const response = await Call(harness, 'clerk', 'post', '/invoices', { visitId: VISIT_ID });
    expect(response.status).toBe(503);
  });

  it('AC-BIL-002-4: an issued invoice cannot be edited or re-issued; only voided (TC-BIL-027)', async () => {
    const id = await CreateIssued(harness, 5000);
    const edit = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 100, discountReason: 'x' });
    expect(edit.status).toBe(409);
    expect(edit.body.error.code).toBe('INVOICE_NOT_EDITABLE');
    expect((await Call(harness, 'clerk', 'post', `/invoices/${id}/issue`)).status).toBe(409);
    const voided = await Call(harness, 'admin', 'post', `/invoices/${id}/void`, { reason: 'Billing error' });
    expect(voided.body.data).toMatchObject({ status: 'void', voidReason: 'Billing error' });
    expect(harness.events.map((event) => event.name)).toEqual(['InvoiceIssued', 'InvoiceVoided']);
  });

  it('cannot issue an empty draft, an unknown invoice is 404, a void invoice cannot be voided twice', async () => {
    const empty = await Call(harness, 'clerk', 'post', '/invoices', { patientId: PATIENT_ID });
    const issue = await Call(harness, 'clerk', 'post', `/invoices/${empty.body.data.id}/issue`);
    expect(issue.status).toBe(422);
    expect(issue.body.error.rule).toBe('INVOICE_EMPTY');
    expect((await Call(harness, 'clerk', 'get', `/invoices/${UNKNOWN_ID}`)).status).toBe(404);
    await Call(harness, 'clerk', 'post', `/invoices/${empty.body.data.id}/void`, { reason: 'Draft not needed' });
    expect((await Call(harness, 'clerk', 'post', `/invoices/${empty.body.data.id}/void`, { reason: 'Again' })).status).toBe(409);
  });

  it('a void needs a reason and is refused when payments exist', async () => {
    const id = await CreateIssued(harness, 5000);
    expect((await Call(harness, 'admin', 'post', `/invoices/${id}/void`, {})).status).toBe(400);
    await Call(harness, 'clerk', 'post', `/invoices/${id}/payments`, { method: 'cash', amountCents: 100 });
    const refused = await Call(harness, 'admin', 'post', `/invoices/${id}/void`, { reason: 'Too late' });
    expect(refused.status).toBe(422);
    expect(refused.body.error.rule).toBe('INVOICE_HAS_PAYMENTS');
  });
});

describe('US-BIL-003 discounts and tax', () => {
  it('applies a discount with a reason and recomputes the total (AC-BIL-003-1)', async () => {
    const id = await CreateDraft(harness, [[10_000, 1]]);
    const response = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 1_500, discountReason: 'Loyalty' });
    expect(response.body.data).toMatchObject({ discountCents: 1_500, discountReason: 'Loyalty', totalCents: 8_500 });
  });

  it('AC-BIL-003-2: a discount above the subtotal is rejected (BR-BIL-04)', async () => {
    const id = await CreateDraft(harness, [[10_000, 1]]);
    const response = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 10_001, discountReason: 'Too much' });
    expect(response.status).toBe(422);
    expect(response.body.error.rule).toBe('BR-BIL-04');
  });

  it('AC-BIL-003-3: a 100 percent discount gives total 0; 0 discount needs no reason', async () => {
    const id = await CreateDraft(harness, [[10_000, 1]]);
    const full = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 10_000, discountReason: 'Charity' });
    expect(full.body.data.totalCents).toBe(0);
    const none = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 0 });
    expect(none.body.data).toMatchObject({ discountCents: 0, discountReason: null, totalCents: 10_000 });
  });

  it('a discount needs a reason', async () => {
    const id = await CreateDraft(harness, [[10_000, 1]]);
    const response = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 100 });
    expect(response.status).toBe(400);
    expect(response.body.error.fieldErrors.discountReason).toBeDefined();
  });

  it('enforces billing.maxDiscountPercent from settings (boundary: exactly at the limit is allowed)', async () => {
    harness.settings.set('billing.maxDiscountPercent', 10);
    const id = await CreateDraft(harness, [[10_000, 1]]);
    const atLimit = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 1_000, discountReason: 'Staff' });
    expect(atLimit.status).toBe(200);
    const over = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 1_001, discountReason: 'Staff' });
    expect(over.status).toBe(422);
    expect(over.body.error.rule).toBe('DISCOUNT_LIMIT');
  });

  it('falls back to the documented default (100 percent) when the setting is invalid', async () => {
    harness.settings.set('billing.maxDiscountPercent', 'lots');
    const id = await CreateDraft(harness, [[10_000, 1]]);
    expect((await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 10_000, discountReason: 'All' })).status).toBe(200);
  });

  it('AC-BIL-003-4: tax rate 0 (default) adds no tax', async () => {
    const id = await CreateDraft(harness, [[1_000, 1]], true);
    const detail = (await Call(harness, 'clerk', 'get', `/invoices/${id}`)).body.data;
    expect(detail).toMatchObject({ taxRateBp: 0, taxCents: 0, totalCents: 1_000 });
  });

  it('TC-BIL-010/012: the configured rate applies to taxable lines of NEW invoices only', async () => {
    const before = await CreateDraft(harness, [[10_000, 1]], true);
    harness.settings.set('billing.taxRateBp', 825);
    const after = await CreateDraft(harness, [[10_000, 1]], true);
    expect((await Call(harness, 'clerk', 'get', `/invoices/${before}`)).body.data).toMatchObject({ taxRateBp: 0, totalCents: 10_000 });
    expect((await Call(harness, 'clerk', 'get', `/invoices/${after}`)).body.data).toMatchObject({
      taxRateBp: 825,
      taxCents: 825,
      totalCents: 10_825,
    });
  });

  it('tax follows the discount and line changes while the invoice is a draft', async () => {
    harness.settings.set('billing.taxRateBp', 1_000);
    const id = await CreateDraft(harness, [[10_000, 1]], true);
    const response = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 1_000, discountReason: 'Promo' });
    expect(response.body.data).toMatchObject({ taxCents: 900, totalCents: 9_900 });
    const more = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, {
      lines: [{ serviceId: AddService(harness, 20_000, true), quantity: 1 }],
    });
    expect(more.body.data).toMatchObject({ subtotalCents: 20_000, discountCents: 1_000, taxCents: 1_900, totalCents: 20_900 });
  });

  it('rejects a line change that leaves the existing discount above the new subtotal', async () => {
    const id = await CreateDraft(harness, [[10_000, 1]]);
    await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 5_000, discountReason: 'Promo' });
    const response = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, {
      lines: [{ serviceId: AddService(harness, 1_000), quantity: 1 }],
    });
    expect(response.status).toBe(422);
  });

  it('validates line quantities (1..999) and card-like text in the reason', async () => {
    const service = AddService(harness, 100);
    expect((await Call(harness, 'clerk', 'post', '/invoices', { patientId: PATIENT_ID, lines: [{ serviceId: service, quantity: 0 }] })).status).toBe(400);
    expect((await Call(harness, 'clerk', 'post', '/invoices', { patientId: PATIENT_ID, lines: [{ serviceId: service, quantity: 1000 }] })).status).toBe(400);
    expect((await Call(harness, 'clerk', 'post', '/invoices', { patientId: PATIENT_ID, lines: [{ serviceId: service, quantity: 999 }] })).status).toBe(201);
    const id = await CreateDraft(harness, [[1_000, 1]]);
    const pan = await Call(harness, 'clerk', 'patch', `/invoices/${id}`, { discountCents: 10, discountReason: '4242 4242 4242 4242' });
    expect(pan.status).toBe(400);
  });
});

describe('invoice list, read audit and public data', () => {
  it('lists with filters, paginates and audits the list and the read', async () => {
    const draft = await CreateDraft(harness, [[100, 1]]);
    const issued = await CreateIssued(harness, 200);
    const all = await Call(harness, 'clerk', 'get', '/invoices');
    expect(all.body.meta.total).toBe(2);
    expect((await Call(harness, 'clerk', 'get', '/invoices?status=draft')).body.data.map((row: { id: string }) => row.id)).toEqual([draft]);
    expect((await Call(harness, 'clerk', 'get', '/invoices?outstanding=true')).body.data.map((row: { id: string }) => row.id)).toEqual([issued]);
    expect((await Call(harness, 'clerk', 'get', `/invoices?patientId=${PATIENT_ID}&pageSize=1&page=2`)).body.data).toHaveLength(1);
    expect((await Call(harness, 'clerk', 'get', '/invoices?from=2999-01-01')).body.data).toEqual([]);
    expect((await Call(harness, 'clerk', 'get', '/invoices?to=2026-11-14')).body.meta.total).toBe(2);
    expect((await Call(harness, 'clerk', 'get', '/invoices?status=bogus')).status).toBe(400);
    await Call(harness, 'clerk', 'get', `/invoices/${draft}`);
    expect(harness.audit.map((event) => event.action)).toEqual(expect.arrayContaining(['billing.invoice.list', 'billing.invoice.read']));
  });

  it('writes an audit row inside the same transaction as the change (rolled back with it)', async () => {
    const before = Rows(harness, 'fake_audit');
    await CreateDraft(harness, [[100, 1]]);
    expect(Rows(harness, 'fake_audit')).toBeGreaterThan(before);
    const failing = await Call(harness, 'clerk', 'post', '/invoices', { visitId: VISIT_ID });
    expect(failing.status).toBe(201);
    const rows = Rows(harness, 'fake_audit');
    expect((await Call(harness, 'clerk', 'post', '/invoices', { visitId: VISIT_ID })).status).toBe(409);
    expect(Rows(harness, 'fake_audit')).toBe(rows);
  });

  it('audit summaries carry IDs only, never the patient name', async () => {
    await CreateDraft(harness, [[100, 1]]);
    expect(JSON.stringify(harness.audit)).not.toContain('Sample, Pat');
  });
});
