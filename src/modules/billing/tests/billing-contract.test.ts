import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import * as publicInterface from '..';
import { Call, CreateHarness, CreateIssued, VISIT_ID, PATIENT_ID, Rows, SYSTEM_USER_ID, UNKNOWN_ID, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

describe('BIL public interface (index.ts contract)', () => {
  it('exports only the documented surface', () => {
    expect(Object.keys(publicInterface).sort()).toEqual(['CreateModule', 'GetInvoiceSummary', 'ListOutstanding', 'manifest']);
  });

  it('returns a ClinicModule with router, manifest and the VisitCompleted subscription', () => {
    expect(harness.module.code).toBe('BIL');
    expect(harness.module.manifest).toBe(publicInterface.manifest);
    expect(harness.module.router).toBeDefined();
    expect(harness.module.provides).toBeUndefined();
    expect(harness.module.subscriptions?.map((subscription) => subscription.event)).toEqual(['VisitCompleted']);
  });

  it('GetInvoiceSummary returns money and IDs only; null for unknown; audited', async () => {
    const id = await CreateIssued(harness, 5_000);
    await Call(harness, 'clerk', 'post', `/invoices/${id}/payments`, { method: 'cash', amountCents: 2_000 });
    const summary = publicInterface.GetInvoiceSummary(id);
    expect(summary).toEqual({
      invoiceId: id,
      invoiceNumber: 'INV-000001',
      patientId: PATIENT_ID,
      visitId: null,
      status: 'partially_paid',
      totalCents: 5_000,
      paidCents: 2_000,
      refundedCents: 0,
      balanceCents: 3_000,
    });
    expect(publicInterface.GetInvoiceSummary(UNKNOWN_ID)).toBeNull();
    expect(harness.audit.at(-1)).toMatchObject({ action: 'billing.invoice.summary' });
  });

  it('ListOutstanding lists balances above zero', async () => {
    await CreateIssued(harness, 5_000);
    expect(publicInterface.ListOutstanding()).toEqual([expect.objectContaining({ totalCents: 5_000, balanceCents: 5_000 })]);
  });

  it('stops serving the public functions after Shutdown', async () => {
    await harness.module.Shutdown?.();
    expect(() => publicInterface.ListOutstanding()).toThrowError('not initialised');
  });
});

describe('VisitCompleted consumer (TC-BIL-009, idempotent)', () => {
  function Deliver(visitId = VISIT_ID, patientId = PATIENT_ID): void {
    const subscription = harness.module.subscriptions?.[0];
    void subscription?.handler({ visitId, patientId, appointmentId: null });
  }

  it('creates one DRAFT invoice shell owned by the system user and audits it', () => {
    Deliver();
    expect(Rows(harness, 'invoices')).toBe(1);
    expect(harness.db.prepare('SELECT status, visit_id AS visitId, created_by AS createdBy, total_cents AS total FROM invoices').get()).toEqual({
      status: 'draft',
      visitId: VISIT_ID,
      createdBy: SYSTEM_USER_ID,
      total: 0,
    });
    expect(harness.audit.at(-1)).toMatchObject({ action: 'billing.invoice.autocreate', userId: SYSTEM_USER_ID });
  });

  it('delivering the same event twice creates nothing new', () => {
    Deliver();
    Deliver();
    expect(Rows(harness, 'invoices')).toBe(1);
  });

  it('a manual invoice for the visit afterwards is rejected as duplicate; the shell can be filled in', async () => {
    Deliver();
    expect((await Call(harness, 'clerk', 'post', '/invoices', { visitId: VISIT_ID })).status).toBe(409);
    const shell = (await Call(harness, 'clerk', 'get', `/invoices?status=draft`)).body.data[0];
    expect(shell.visitId).toBe(VISIT_ID);
  });

  it('skips quietly when no system user can be resolved (event handlers must not throw)', () => {
    harness.systemUser.value = null;
    expect(() => Deliver()).not.toThrow();
    expect(Rows(harness, 'invoices')).toBe(0);
  });
});

describe('module.manifest.json', () => {
  const manifest = JSON.parse(readFileSync(resolve(__dirname, '..', 'module.manifest.json'), 'utf8')) as typeof publicInterface.manifest;

  it('matches the component design', () => {
    expect(manifest.code).toBe('BIL');
    expect(manifest.permissions).toEqual([
      'billing.read',
      'catalogue.manage',
      'invoices.create',
      'invoices.issue',
      'invoices.void',
      'payments.record',
      'refunds.request',
      'refunds.approve',
      'billing.print',
    ]);
    expect(manifest.eventsEmitted.sort()).toEqual(['InvoiceIssued', 'InvoiceVoided', 'PaymentRecorded', 'RefundApproved']);
    expect(manifest.eventsConsumed).toEqual(['VisitCompleted']);
    expect(manifest.apiPrefixes).toEqual(['/services', '/invoices', '/payments', '/refunds']);
  });

  it('stores no PHI columns and no card columns in any BIL table', () => {
    const tables = ['services', 'invoices', 'invoice_lines', 'payments', 'refunds'];
    const columns = tables.flatMap((table) => (harness.db.pragma(`table_info(${table})`) as Array<{ name: string }>).map((column) => column.name));
    expect(columns.filter((name) => name.endsWith('_enc'))).toEqual([]);
    expect(columns.filter((name) => /card|pan|cvv|cvc/i.test(name))).toEqual([]);
  });
});
