import { beforeEach, describe, expect, it } from 'vitest';
import { Call, CreateDraft, CreateHarness, CreateIssued, UNKNOWN_ID, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

async function PaidInvoice(price = 6_500): Promise<{ invoiceId: string; paymentId: string }> {
  const invoiceId = await CreateIssued(harness, price);
  const payment = await Call(harness, 'clerk', 'post', `/invoices/${invoiceId}/payments`, { method: 'cash', amountCents: price });
  return { invoiceId, paymentId: payment.body.data.payment.id };
}

async function RequestRefund(paymentId: string, amountCents: number, reason = 'Service not performed') {
  return Call(harness, 'clerk', 'post', `/payments/${paymentId}/refunds`, { amountCents, reason });
}

describe('US-BIL-006 refunds', () => {
  it('AC-BIL-006-1: clerk requests, a different admin approves, balance and status update, event and audit emitted', async () => {
    const { invoiceId, paymentId } = await PaidInvoice();
    const requested = await RequestRefund(paymentId, 1_500);
    expect(requested.status).toBe(201);
    expect(requested.body.data).toMatchObject({ status: 'requested', amountCents: 1_500, invoiceNumber: 'INV-000001' });
    const approved = await Call(harness, 'admin', 'post', `/refunds/${requested.body.data.id}/approve`, { note: 'OK' });
    expect(approved.status).toBe(200);
    expect(approved.body.data).toMatchObject({ status: 'approved', decidedBy: 'user-admin', decisionNote: 'OK' });
    const invoice = (await Call(harness, 'clerk', 'get', `/invoices/${invoiceId}`)).body.data;
    expect(invoice).toMatchObject({ refundedCents: 1_500, balanceCents: 1_500, status: 'partially_paid' });
    expect(invoice.payments[0].refundedCents).toBe(1_500);
    expect(harness.events.at(-1)).toMatchObject({ name: 'RefundApproved', payload: { invoiceId } });
    expect(harness.audit.map((event) => event.action)).toEqual(expect.arrayContaining(['billing.refund.request', 'billing.refund.approve']));
  });

  it('a full refund returns the invoice to issued with the whole balance owing again', async () => {
    const { invoiceId, paymentId } = await PaidInvoice(1_000);
    const requested = await RequestRefund(paymentId, 1_000);
    await Call(harness, 'admin', 'post', `/refunds/${requested.body.data.id}/approve`, {});
    expect((await Call(harness, 'clerk', 'get', `/invoices/${invoiceId}`)).body.data).toMatchObject({ status: 'issued', balanceCents: 1_000 });
  });

  it('AC-BIL-006-2: a refund above the amount paid is rejected; the boundary (equal) is accepted; pending requests reserve the amount', async () => {
    const { paymentId } = await PaidInvoice(1_000);
    const tooHigh = await RequestRefund(paymentId, 1_001);
    expect(tooHigh.status).toBe(422);
    expect(tooHigh.body.error.rule).toBe('BR-BIL-08');
    expect((await RequestRefund(paymentId, 600)).status).toBe(201);
    expect((await RequestRefund(paymentId, 401)).status).toBe(422);
    expect((await RequestRefund(paymentId, 400)).status).toBe(201);
  });

  it('a reason is mandatory and must not contain card numbers; unknown payment is 404', async () => {
    const { paymentId } = await PaidInvoice();
    expect((await Call(harness, 'clerk', 'post', `/payments/${paymentId}/refunds`, { amountCents: 100 })).status).toBe(400);
    expect((await RequestRefund(paymentId, 100, '4242424242424242')).status).toBe(400);
    expect((await RequestRefund(UNKNOWN_ID, 100)).status).toBe(404);
  });

  it('AC-BIL-006-3: the requester cannot approve or reject their own refund (403, audited as denied)', async () => {
    const { paymentId } = await PaidInvoice();
    const refund = (await Call(harness, 'both', 'post', `/payments/${paymentId}/refunds`, { amountCents: 100, reason: 'Duplicate charge' })).body.data;
    const approve = await Call(harness, 'both', 'post', `/refunds/${refund.id}/approve`, {});
    expect(approve.status).toBe(403);
    expect(approve.body.error.code).toBe('SEPARATION_OF_DUTIES');
    expect(harness.audit.at(-1)).toMatchObject({ action: 'billing.refund.decide', outcome: 'denied' });
    expect((await Call(harness, 'both', 'post', `/refunds/${refund.id}/reject`, {})).status).toBe(403);
    expect((await Call(harness, 'admin', 'get', '/refunds?status=requested')).body.data).toHaveLength(1);
  });

  it('a clerk cannot approve (permission), and a decided refund cannot be decided again', async () => {
    const { paymentId } = await PaidInvoice();
    const refund = (await RequestRefund(paymentId, 100)).body.data;
    expect((await Call(harness, 'clerk', 'post', `/refunds/${refund.id}/approve`, {})).status).toBe(403);
    const rejected = await Call(harness, 'admin', 'post', `/refunds/${refund.id}/reject`, { note: 'Not justified' });
    expect(rejected.body.data.status).toBe('rejected');
    expect((await Call(harness, 'admin', 'post', `/refunds/${refund.id}/approve`, {})).status).toBe(409);
    expect((await Call(harness, 'admin', 'post', `/refunds/${UNKNOWN_ID}/approve`, {})).status).toBe(404);
  });

  it('a rejected refund releases the amount and does not change the invoice', async () => {
    const { invoiceId, paymentId } = await PaidInvoice(1_000);
    const first = (await RequestRefund(paymentId, 1_000)).body.data;
    await Call(harness, 'admin', 'post', `/refunds/${first.id}/reject`, {});
    expect((await Call(harness, 'clerk', 'get', `/invoices/${invoiceId}`)).body.data).toMatchObject({ status: 'paid', refundedCents: 0 });
    expect((await RequestRefund(paymentId, 1_000)).status).toBe(201);
  });

  it('refund list filters by status and is audited', async () => {
    const { paymentId } = await PaidInvoice();
    await RequestRefund(paymentId, 100);
    expect((await Call(harness, 'admin', 'get', '/refunds')).body.data).toHaveLength(1);
    expect((await Call(harness, 'admin', 'get', '/refunds?status=approved')).body.data).toHaveLength(0);
    expect((await Call(harness, 'admin', 'get', '/refunds?status=zzz')).status).toBe(400);
    expect(harness.audit.map((event) => event.action)).toContain('billing.refund.list');
  });
});

describe('US-BIL-007 print', () => {
  it('AC-BIL-007-1: an issued invoice prints lines, totals, clinic profile and a SIMULATED label for card payments; audited', async () => {
    harness.settings.set('clinic.name', 'Sample Clinic');
    const invoiceId = await CreateIssued(harness, 6_500);
    await Call(harness, 'clerk', 'post', `/invoices/${invoiceId}/payments`, { method: 'card_simulated', amountCents: 2_000 });
    const response = await Call(harness, 'clerk', 'get', `/invoices/${invoiceId}/print`);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      isDraft: false,
      isVoid: false,
      hasSimulatedPayments: true,
      clinic: { name: 'Sample Clinic' },
    });
    expect(response.body.data.simulatedNotice).toContain('SIMULATED');
    expect(response.body.data.invoice.lines).toHaveLength(1);
    expect(response.body.data.invoice.payments[0].receiptNumber).toBeDefined();
    expect(harness.audit.at(-1)).toMatchObject({ action: 'billing.invoice.print', entityId: invoiceId });
  });

  it('AC-BIL-007-2: a draft prints with the draft flag; cash-only has no simulated notice', async () => {
    const draft = await CreateDraft(harness, [[100, 1]]);
    expect((await Call(harness, 'clerk', 'get', `/invoices/${draft}/print`)).body.data).toMatchObject({
      isDraft: true,
      simulatedNotice: null,
    });
  });

  it('TC-BIL-025: an unknown invoice is 404 without leaking data; admin may print (matrix)', async () => {
    const response = await Call(harness, 'clerk', 'get', `/invoices/${UNKNOWN_ID}/print`);
    expect(response.status).toBe(404);
    expect(JSON.stringify(response.body)).not.toContain('Sample');
    const invoiceId = await CreateIssued(harness, 100);
    expect((await Call(harness, 'admin', 'get', `/invoices/${invoiceId}/print`)).status).toBe(200);
  });
});
