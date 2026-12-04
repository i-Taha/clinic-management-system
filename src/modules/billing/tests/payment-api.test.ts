import { beforeEach, describe, expect, it } from 'vitest';
import { Call, CreateDraft, CreateHarness, CreateIssued, Rows, UNKNOWN_ID, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

async function Pay(invoiceId: string, body: object, headers: Record<string, string> = {}) {
  return Call(harness, 'clerk', 'post', `/invoices/${invoiceId}/payments`, body, headers);
}

async function Invoice(id: string) {
  return (await Call(harness, 'clerk', 'get', `/invoices/${id}`)).body.data;
}

describe('US-BIL-004 record payment', () => {
  it('AC-BIL-004-1: a cash payment equal to the balance makes the invoice paid and gives a receipt number (TC-BIL-020)', async () => {
    const id = await CreateIssued(harness, 6_500);
    const response = await Pay(id, { method: 'cash', amountCents: 6_500, reference: 'Till 2' });
    expect(response.status).toBe(201);
    expect(response.body.data.payment).toMatchObject({ method: 'cash', isSimulated: false, amountCents: 6_500, reference: 'Till 2' });
    expect(response.body.data.payment.receiptNumber).toMatch(/^RCT-[0-9A-F]{8}$/);
    expect(response.body.data.invoice).toMatchObject({ status: 'paid', balanceCents: 0, paidCents: 6_500 });
    expect(harness.events.at(-1)).toMatchObject({ name: 'PaymentRecorded', payload: { invoiceId: id } });
    expect(harness.audit.map((event) => event.action)).toContain('billing.payment.record');
  });

  it('AC-BIL-004-2: an approved simulated card payment is flagged SIMULATED and stores no card data', async () => {
    const id = await CreateIssued(harness, 6_500);
    const response = await Pay(id, { method: 'card_simulated', amountCents: 6_500, cardToken: 'SIM-APPROVE' });
    expect(response.status).toBe(201);
    expect(response.body.data.payment).toMatchObject({ method: 'card_simulated', isSimulated: true });
    expect(response.body.data.payment.reference).toMatch(/^SIM-[0-9A-F]{10}$/);
    const columns = (harness.db.pragma('table_info(payments)') as Array<{ name: string }>).map((column) => column.name);
    expect(columns).not.toEqual(expect.arrayContaining(['card_number', 'pan', 'cvv', 'expiry']));
    const raw = JSON.stringify(harness.db.prepare('SELECT * FROM payments').all());
    expect(raw).not.toMatch(/\d{13,}/);
  });

  it('a card payment without a token defaults to the approving test token', async () => {
    const id = await CreateIssued(harness, 1_000);
    expect((await Pay(id, { method: 'card_simulated', amountCents: 1_000 })).status).toBe(201);
  });

  it('AC-BIL-004-4: a simulated decline leaves the balance unchanged, answers a clear message and is audited (TC-BIL-029)', async () => {
    const id = await CreateIssued(harness, 6_500);
    const response = await Pay(id, { method: 'card_simulated', amountCents: 6_500, cardToken: 'SIM-DECLINE' });
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('PAYMENT_DECLINED');
    expect(response.body.error.message).toContain('declined');
    expect(await Invoice(id)).toMatchObject({ status: 'issued', paidCents: 0, balanceCents: 6_500 });
    expect(Rows(harness, 'payments')).toBe(0);
    expect(harness.audit).toContainEqual(expect.objectContaining({ action: 'billing.payment.declined', outcome: 'failure' }));
    expect(harness.events.map((event) => event.name)).not.toContain('PaymentRecorded');
  });

  it('rejects card numbers in the reference and in the card token (G-34)', async () => {
    const id = await CreateIssued(harness, 1_000);
    const reference = await Pay(id, { method: 'cash', amountCents: 100, reference: '4242 4242 4242 4242' });
    expect(reference.status).toBe(400);
    expect(reference.body.error.fieldErrors.reference).toBeDefined();
    const token = await Pay(id, { method: 'card_simulated', amountCents: 100, cardToken: '4242424242424242' });
    expect(token.status).toBe(400);
    expect(token.body.error.fieldErrors.cardToken).toBeDefined();
    expect((await Pay(id, { method: 'cash', amountCents: 100, cardToken: 'SIM-APPROVE' })).status).toBe(400);
    expect(Rows(harness, 'payments')).toBe(0);
  });

  it('TC-BIL-017: zero, negative and fractional amounts are rejected; unknown fields too', async () => {
    const id = await CreateIssued(harness, 1_000);
    for (const amountCents of [0, -5, 1.5]) {
      expect((await Pay(id, { method: 'cash', amountCents })).status).toBe(400);
    }
    expect((await Pay(id, { method: 'cheque', amountCents: 100 })).status).toBe(400);
    expect((await Pay(id, { method: 'cash', amountCents: 100, cardNumber: '1' })).status).toBe(400);
  });

  it('only issued or partially paid invoices accept payments; unknown is 404', async () => {
    const draft = await CreateDraft(harness, [[1_000, 1]]);
    expect((await Pay(draft, { method: 'cash', amountCents: 100 })).status).toBe(409);
    const paid = await CreateIssued(harness, 100);
    await Pay(paid, { method: 'cash', amountCents: 100 });
    expect((await Pay(paid, { method: 'cash', amountCents: 1 })).body.error.code).toBe('OVERPAYMENT');
    const voided = await CreateIssued(harness, 100);
    await Call(harness, 'admin', 'post', `/invoices/${voided}/void`, { reason: 'Mistake' });
    expect((await Pay(voided, { method: 'cash', amountCents: 1 })).status).toBe(409);
    expect((await Pay(UNKNOWN_ID, { method: 'cash', amountCents: 1 })).status).toBe(404);
  });
});

describe('US-BIL-005 partial payments and balance', () => {
  it('AC-BIL-005-1: 40.00 of 100.00 leaves 60.00 and status partially_paid', async () => {
    const id = await CreateIssued(harness, 10_000);
    const response = await Pay(id, { method: 'cash', amountCents: 4_000 });
    expect(response.body.data.invoice).toMatchObject({ status: 'partially_paid', balanceCents: 6_000 });
  });

  it('AC-BIL-004-3 / TC-BIL-016: a payment above the balance is rejected with 409 OVERPAYMENT and nothing changes', async () => {
    const id = await CreateIssued(harness, 6_500);
    const response = await Pay(id, { method: 'cash', amountCents: 999_999 });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('OVERPAYMENT');
    expect(response.body.error.balanceCents).toBe(6_500);
    expect(await Invoice(id)).toMatchObject({ status: 'issued', paidCents: 0 });
  });

  it('boundary: balance + 1 is rejected, balance - 1 leaves 1 cent, the last cent closes the invoice (AC-BIL-005-3)', async () => {
    const id = await CreateIssued(harness, 1_000);
    expect((await Pay(id, { method: 'cash', amountCents: 1_001 })).status).toBe(409);
    expect((await Pay(id, { method: 'cash', amountCents: 999 })).body.data.invoice.balanceCents).toBe(1);
    const last = await Pay(id, { method: 'cash', amountCents: 1 });
    expect(last.body.data.invoice).toMatchObject({ status: 'paid', balanceCents: 0 });
  });

  it('AC-BIL-005-2: the outstanding list shows balances; paid and draft invoices are excluded (TC-BIL-030)', async () => {
    const owing = await CreateIssued(harness, 10_000);
    await Pay(owing, { method: 'cash', amountCents: 2_500 });
    const settled = await CreateIssued(harness, 500);
    await Pay(settled, { method: 'cash', amountCents: 500 });
    await CreateDraft(harness, [[900, 1]]);
    const response = await Call(harness, 'clerk', 'get', '/invoices?outstanding=true');
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({ id: owing, balanceCents: 7_500, status: 'partially_paid' });
    expect(harness.module.api.ListOutstanding()).toEqual([
      expect.objectContaining({ invoiceId: owing, balanceCents: 7_500 }),
    ]);
  });
});

describe('idempotency (API spec section 1)', () => {
  const headers = { 'Idempotency-Key': 'pay-key-0001' };

  it('the same key returns the first payment and records it once', async () => {
    const id = await CreateIssued(harness, 5_000);
    const first = await Pay(id, { method: 'cash', amountCents: 2_000 }, headers);
    const second = await Pay(id, { method: 'cash', amountCents: 2_000 }, headers);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.data.replayed).toBe(true);
    expect(second.body.data.payment.id).toBe(first.body.data.payment.id);
    expect(Rows(harness, 'payments')).toBe(1);
    expect(harness.events.filter((event) => event.name === 'PaymentRecorded')).toHaveLength(1);
  });

  it('a different key is a new payment; the key expires after 24 hours', async () => {
    const id = await CreateIssued(harness, 5_000);
    await Pay(id, { method: 'cash', amountCents: 1_000 }, headers);
    await Pay(id, { method: 'cash', amountCents: 1_000 }, { 'Idempotency-Key': 'pay-key-0002' });
    expect(Rows(harness, 'payments')).toBe(2);
    harness.clock.Advance(24 * 60 * 60 * 1000 + 1);
    expect((await Pay(id, { method: 'cash', amountCents: 1_000 }, headers)).status).toBe(201);
    expect(Rows(harness, 'payments')).toBe(3);
  });

  it('a malformed key is a validation error', async () => {
    const id = await CreateIssued(harness, 5_000);
    const response = await Pay(id, { method: 'cash', amountCents: 100 }, { 'Idempotency-Key': 'short' });
    expect(response.status).toBe(400);
  });
});
