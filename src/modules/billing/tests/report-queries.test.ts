import { beforeEach, describe, expect, it } from 'vitest';
import type { ReportQueryPort } from '../../../shared/contracts';
import { AllocateCents } from '../reports/allocate-cents';
import { RegisterReportQueries } from '../reports/report-queries';
import { CreateHarness, PATIENT_ID, VISIT_ID, type Harness } from './test-harness';

let harness: Harness;
let ports: Map<string, ReportQueryPort>;

function Run(name: string, params: Record<string, unknown>): unknown {
  const port = ports.get(name);
  if (!port) throw new Error(`not registered: ${name}`);
  return port.Execute(params);
}

beforeEach(() => {
  harness = CreateHarness();
  ports = new Map();
  harness.db.pragma('foreign_keys = OFF');
  RegisterReportQueries(
    {
      db: harness.db,
      reports: { Register: (port) => void ports.set(port.name, port), List: () => [], Find: () => undefined },
    },
    {
      GetVisitSummaryForBilling: (visitId) => {
        if (harness.failVisits.value) throw new Error('VIS down');
        return harness.visits.get(visitId) ?? null;
      },
    },
  );
});

function AddService(id: string, code: string, name: string): void {
  harness.db
    .prepare(
      `INSERT INTO services (id, code, name, price_cents, created_at, updated_at) VALUES (?, ?, ?, 100, 'n', 'n')`,
    )
    .run(id, code, name);
}

interface InvoiceOptions {
  status?: string;
  total?: number;
  paid?: number;
  refunded?: number;
  issuedAt?: string | null;
  visitId?: string | null;
}

function AddInvoice(id: string, options: InvoiceOptions): void {
  const total = options.total ?? 10_000;
  harness.db
    .prepare(
      `INSERT INTO invoices (id, invoice_number, patient_id, visit_id, status, subtotal_cents, total_cents, paid_cents,
         refunded_cents, issued_at, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'user-clerk', 'n', 'n')`,
    )
    .run(
      id,
      `INV-${id}`,
      PATIENT_ID,
      options.visitId ?? null,
      options.status ?? 'issued',
      total,
      total,
      options.paid ?? 0,
      options.refunded ?? 0,
      options.issuedAt === undefined ? '2026-11-01T08:00:00.000Z' : options.issuedAt,
    );
}

function AddLine(invoiceId: string, serviceId: string | null, totalCents: number): void {
  harness.db
    .prepare(
      `INSERT INTO invoice_lines (id, invoice_id, service_id, description, quantity, unit_price_cents, line_total_cents)
       VALUES (?, ?, ?, 'Line', 1, ?, ?)`,
    )
    .run(`${invoiceId}-${totalCents}-${serviceId}`, invoiceId, serviceId, totalCents, totalCents);
}

function AddPayment(id: string, invoiceId: string, method: 'cash' | 'card_simulated', cents: number, at: string): void {
  harness.db
    .prepare(
      `INSERT INTO payments (id, invoice_id, method, amount_cents, is_simulated, received_by, received_at)
       VALUES (?, ?, ?, ?, ?, 'user-clerk', ?)`,
    )
    .run(id, invoiceId, method, cents, method === 'card_simulated' ? 1 : 0, at);
}

function AddRefund(id: string, paymentId: string, invoiceId: string, cents: number, status: string, at: string | null): void {
  harness.db
    .prepare(
      `INSERT INTO refunds (id, payment_id, invoice_id, amount_cents, reason, status, requested_by, requested_at, decided_by, decided_at)
       VALUES (?, ?, ?, ?, 'reason', ?, 'user-clerk', '2026-11-01T00:00:00.000Z', ?, ?)`,
    )
    .run(id, paymentId, invoiceId, cents, status, at === null ? null : 'user-admin', at);
}

describe('BIL report queries', () => {
  it('registers the five documented names under module BIL', () => {
    expect([...ports.keys()].sort()).toEqual([
      'billing.outstandingInvoices',
      'billing.paymentsByMethod',
      'billing.revenueByDay',
      'billing.revenueByDoctor',
      'billing.revenueByService',
    ]);
    expect([...ports.values()].every((port) => port.moduleCode === 'BIL')).toBe(true);
  });

  it('revenueByDay: gross per payment day, only APPROVED refunds on their approval day, integer cents', () => {
    AddInvoice('i1', { status: 'partially_paid', paid: 7_000, refunded: 1_000 });
    AddPayment('p1', 'i1', 'cash', 4_000, '2026-11-10T09:00:00.000Z');
    AddPayment('p2', 'i1', 'card_simulated', 3_000, '2026-11-11T09:00:00.000Z');
    AddRefund('r1', 'p1', 'i1', 1_000, 'approved', '2026-11-11T10:00:00.000Z');
    AddRefund('r2', 'p1', 'i1', 500, 'requested', null);
    AddRefund('r3', 'p1', 'i1', 700, 'rejected', '2026-11-10T10:00:00.000Z');
    AddPayment('p3', 'i1', 'cash', 999, '2026-11-30T09:00:00.000Z');
    expect(Run('billing.revenueByDay', { from: '2026-11-10', to: '2026-11-12' })).toEqual([
      { key: '2026-11-10', grossCents: 4_000, refundsCents: 0 },
      { key: '2026-11-11', grossCents: 3_000, refundsCents: 1_000 },
    ]);
  });

  it('revenueByDay: a refund-only day is listed with zero gross; empty range gives []', () => {
    AddInvoice('i1', { status: 'partially_paid', paid: 1_000, refunded: 400 });
    AddPayment('p1', 'i1', 'cash', 1_000, '2026-11-01T09:00:00.000Z');
    AddRefund('r1', 'p1', 'i1', 400, 'approved', '2026-11-12T10:00:00.000Z');
    expect(Run('billing.revenueByDay', { from: '2026-11-12', to: '2026-11-12' })).toEqual([
      { key: '2026-11-12', grossCents: 0, refundsCents: 400 },
    ]);
    expect(Run('billing.revenueByDay', { from: '2026-12-01', to: '2026-12-02' })).toEqual([]);
  });

  it('revenueByService: allocates payments and approved refunds to lines without losing a cent', () => {
    AddService('s1', 'CONS', 'Consultation');
    AddService('s2', 'LAB', 'Lab test');
    AddInvoice('i1', { status: 'partially_paid', total: 10_000, paid: 10_000, refunded: 1_000 });
    AddLine('i1', 's1', 7_500);
    AddLine('i1', 's2', 2_500);
    AddPayment('p1', 'i1', 'cash', 10_000, '2026-11-10T09:00:00.000Z');
    AddRefund('r1', 'p1', 'i1', 1_000, 'approved', '2026-11-10T11:00:00.000Z');
    AddRefund('r2', 'p1', 'i1', 2_000, 'requested', null);
    expect(Run('billing.revenueByService', { from: '2026-11-10', to: '2026-11-10' })).toEqual([
      { key: 'CONS', label: 'Consultation', grossCents: 7_500, refundsCents: 750 },
      { key: 'LAB', label: 'Lab test', grossCents: 2_500, refundsCents: 250 },
    ]);
  });

  it('revenueByService: odd amounts still add up and free-text lines go to "unlisted"', () => {
    AddService('s1', 'A', 'Alpha');
    AddInvoice('i1', { status: 'paid', total: 100, paid: 100 });
    AddLine('i1', 's1', 33);
    AddLine('i1', null, 33);
    AddLine('i1', 's1', 34);
    AddPayment('p1', 'i1', 'cash', 100, '2026-11-10T09:00:00.000Z');
    const rows = Run('billing.revenueByService', { from: '2026-11-10', to: '2026-11-10' }) as Array<{
      key: string;
      grossCents: number;
    }>;
    expect(rows.reduce((sum, row) => sum + row.grossCents, 0)).toBe(100);
    expect(rows.map((row) => row.key)).toEqual(['A', 'unlisted']);
  });

  it('revenueByDoctor: groups by the visit doctor from VIS; no visit means "unassigned"', () => {
    harness.visits.set(VISIT_ID, { visitId: VISIT_ID, patientId: PATIENT_ID, doctorId: 'doc-1', status: 'completed' });
    AddInvoice('i1', { status: 'paid', total: 500, paid: 500, visitId: VISIT_ID });
    AddInvoice('i2', { status: 'paid', total: 300, paid: 300, visitId: null });
    AddPayment('p1', 'i1', 'cash', 500, '2026-11-10T09:00:00.000Z');
    AddPayment('p2', 'i2', 'cash', 300, '2026-11-10T09:00:00.000Z');
    expect(Run('billing.revenueByDoctor', { from: '2026-11-10', to: '2026-11-10' })).toEqual([
      { key: 'doc-1', grossCents: 500, refundsCents: 0 },
      { key: 'unassigned', grossCents: 300, refundsCents: 0 },
    ]);
  });

  it('revenueByDoctor: throws when VIS is unavailable (RPT shows "not available")', () => {
    AddInvoice('i1', { status: 'paid', total: 500, paid: 500, visitId: VISIT_ID });
    AddPayment('p1', 'i1', 'cash', 500, '2026-11-10T09:00:00.000Z');
    harness.failVisits.value = true;
    expect(() => Run('billing.revenueByDoctor', { from: '2026-11-10', to: '2026-11-10' })).toThrow('VIS down');
  });

  it('paymentsByMethod: counts and sums per method in range', () => {
    AddInvoice('i1', { status: 'paid', total: 900, paid: 900 });
    AddPayment('p1', 'i1', 'cash', 200, '2026-11-10T09:00:00.000Z');
    AddPayment('p2', 'i1', 'cash', 300, '2026-11-11T09:00:00.000Z');
    AddPayment('p3', 'i1', 'card_simulated', 400, '2026-11-11T09:00:00.000Z');
    AddPayment('p4', 'i1', 'cash', 50, '2026-12-11T09:00:00.000Z');
    expect(Run('billing.paymentsByMethod', { from: '2026-11-10', to: '2026-11-11' })).toEqual([
      { method: 'card_simulated', count: 1, amountCents: 400 },
      { method: 'cash', count: 2, amountCents: 500 },
    ]);
  });

  it('outstandingInvoices: issued or partly paid with balance, net of approved refunds; not draft, void or paid', () => {
    AddInvoice('open', { status: 'issued', total: 1_000, issuedAt: '2026-10-01T08:00:00.000Z' });
    AddInvoice('part', { status: 'partially_paid', total: 1_000, paid: 400, issuedAt: '2026-10-05T08:00:00.000Z' });
    AddInvoice('refunded', {
      status: 'partially_paid',
      total: 1_000,
      paid: 1_000,
      refunded: 250,
      issuedAt: '2026-10-06T08:00:00.000Z',
    });
    AddInvoice('paid', { status: 'paid', total: 1_000, paid: 1_000 });
    AddInvoice('void', { status: 'void', total: 1_000, issuedAt: '2026-10-01T08:00:00.000Z' });
    AddInvoice('draft', { status: 'draft', total: 1_000, issuedAt: null });
    AddInvoice('later', { status: 'issued', total: 1_000, issuedAt: '2026-11-20T08:00:00.000Z' });
    expect(Run('billing.outstandingInvoices', { asOf: '2026-11-14' })).toEqual([
      { invoiceId: 'open', invoiceNumber: 'INV-open', issuedAt: '2026-10-01T08:00:00.000Z', balanceCents: 1_000 },
      { invoiceId: 'part', invoiceNumber: 'INV-part', issuedAt: '2026-10-05T08:00:00.000Z', balanceCents: 600 },
      { invoiceId: 'refunded', invoiceNumber: 'INV-refunded', issuedAt: '2026-10-06T08:00:00.000Z', balanceCents: 250 },
    ]);
  });

  it('results contain no patient identifiers', () => {
    AddInvoice('i1', { status: 'issued', total: 100 });
    expect(JSON.stringify(Run('billing.outstandingInvoices', { asOf: '2026-11-14' }))).not.toContain(PATIENT_ID);
  });

  it('rejects malformed parameters', () => {
    expect(() => Run('billing.revenueByDay', { from: 'x', to: '2026-11-12' })).toThrow();
    expect(() => Run('billing.outstandingInvoices', {})).toThrow();
  });

  it('is a no-op when the context has no registry', () => {
    const visits = { GetVisitSummaryForBilling: () => null };
    expect(() => RegisterReportQueries({ db: harness.db } as never, visits)).not.toThrow();
  });
});

describe('AllocateCents', () => {
  it('always adds up to the amount and favours the largest remainders', () => {
    expect(AllocateCents(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(AllocateCents(5, [0, 0])).toEqual([5, 0]);
    expect(AllocateCents(0, [3, 4])).toEqual([0, 0]);
    expect(AllocateCents(10, [])).toEqual([]);
  });
});
