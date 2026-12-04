import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { BucketFor } from '../service/outstanding-report';
import type { ReportResult } from '../types/report-types';
import { CreateHarness, RegisterAllQueries, RegisterBillingQueries, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
  RegisterAllQueries(harness);
  RegisterBillingQueries(harness);
});

function Get(path: string, role: string) {
  return request(harness.app).get(`/api/v1${path}`).set('x-test-role', role);
}

/** Expected appointment-report row: every status column present (0 when not given). */
function DayRow(day: string, counts: Record<string, number>): Record<string, string | number> {
  const statuses = [
    ['scheduled', 'scheduled'],
    ['checked_in', 'checkedIn'],
    ['in_consultation', 'inConsultation'],
    ['completed', 'completed'],
    ['cancelled', 'cancelled'],
    ['no_show', 'noShow'],
  ] as const;
  const entries = statuses.map(([column, alias]) => [column, counts[alias] ?? 0] as const);
  return Object.fromEntries([['day', day], ...entries, ['total', entries.reduce((sum, [, count]) => sum + count, 0)]]);
}

async function Run(path: string, role: string): Promise<ReportResult> {
  const response = await Get(path, role);
  expect(response.status).toBe(200);
  return response.body.data as ReportResult;
}

describe('US-RPT-002 appointment and patient reports', () => {
  it('shows counts by day and status with totals (AC-RPT-002-1) (TC-RPT-003)', async () => {
    const report = await Run('/reports/appointments?from=2026-11-15&to=2026-11-16', 'receptionist');
    expect(report.available).toBe(true);
    expect(report.summary.find((item) => item.label === 'Appointments')?.value).toBe(9);
    expect(report.sections[0]?.rows).toEqual([
      DayRow('2026-11-15', { completed: 4 }),
      DayRow('2026-11-16', { scheduled: 3, checkedIn: 1, noShow: 1 }),
    ]);
  });

  it('passes the range to the owning query and defaults to the last 30 days', async () => {
    await Run('/reports/appointments', 'admin');
    expect(harness.calls.get('appointments.countByDay')?.[0]).toEqual({ from: '2026-10-18', to: '2026-11-16' });
  });

  it('rejects an end date before the start date with a field message (AC-RPT-002-2, TC-RPT-005)', async () => {
    const response = await Get('/reports/appointments?from=2026-11-16&to=2026-11-15', 'admin');
    expect(response.status).toBe(400);
    expect(response.body.error.fieldErrors['query.to'][0]).toMatch(/on or after/);
  });

  it('accepts a same-day range and rejects ranges over 366 days, bad dates and unknown parameters', async () => {
    expect((await Get('/reports/appointments?from=2026-11-16&to=2026-11-16', 'admin')).status).toBe(200);
    expect((await Get('/reports/appointments?from=2025-01-01&to=2026-11-16', 'admin')).status).toBe(400);
    expect((await Get('/reports/appointments?from=2026-02-30&to=2026-03-01', 'admin')).status).toBe(400);
    expect((await Get('/reports/appointments?foo=1', 'admin')).status).toBe(400);
  });

  it('returns an empty table (not an error) for an empty range (TC-RPT-004)', async () => {
    harness.Register('appointments.countByDay', () => []);
    const report = await Run('/reports/appointments?from=2026-01-01&to=2026-01-02', 'admin');
    expect(report.available).toBe(true);
    expect(report.sections[0]?.rows).toEqual([]);
  });

  it('forces a doctor to their own appointments and refuses another doctor id', async () => {
    await Run('/reports/appointments', 'doctor');
    expect(harness.calls.get('appointments.countByDay')?.[0]?.doctorId).toBe('doc-profile-1');
    expect((await Get('/reports/appointments?doctorId=doc-profile-2', 'doctor')).status).toBe(403);
    // F-06: service-level denial is audited with IDs only
    expect(harness.audit.at(-1)).toMatchObject({ action: 'report.denied', outcome: 'denied', entityId: 'appointments' });
    expect(JSON.stringify(harness.audit.at(-1))).not.toContain('doc-profile-2');
    expect((await Get('/reports/appointments?doctorId=doc-profile-1', 'doctor')).status).toBe(200);
  });

  it('lets an admin filter by doctor', async () => {
    await Run('/reports/appointments?doctorId=doc-profile-2', 'admin');
    expect(harness.calls.get('appointments.countByDay')?.[0]?.doctorId).toBe('doc-profile-2');
  });

  it('reports new patients per day with totals; only admin and receptionist may open it', async () => {
    const report = await Run('/reports/patients?from=2026-11-15&to=2026-11-16', 'receptionist');
    expect(report.summary.map((item) => item.value)).toEqual([5, 40, 38]);
    expect(report.sections[0]?.rows).toEqual([
      { day: '2026-11-15', registered: 2 },
      { day: '2026-11-16', registered: 3 },
    ]);
    for (const role of ['doctor', 'billing_clerk', 'pharmacist', 'nurse']) {
      expect((await Get('/reports/patients', role)).status).toBe(403);
    }
  });
});

describe('US-RPT-003 revenue and outstanding invoices', () => {
  it('computes revenue net of approved refunds per day (AC-RPT-003-1/2, TC-RPT-006/007) (TC-RPT-014)', async () => {
    const report = await Run('/reports/revenue?from=2026-11-15&to=2026-11-16&groupBy=day', 'billing_clerk');
    expect(report.summary.map((item) => item.value)).toEqual([35050, 5000, 30050]);
    expect(report.sections[0]?.rows[1]).toMatchObject({ group: '2026-11-16', gross: 25050, refunds: 5000, net: 20050 });
    expect(report.sections[1]?.rows).toEqual([
      { method: 'cash', count: 3, amount: 20000 },
      { method: 'card', count: 1, amount: 15050 },
    ]);
  });

  it('groups by service and by doctor (doctor name resolved through AUT)', async () => {
    const byService = await Run('/reports/revenue?groupBy=service', 'admin');
    expect(byService.sections[0]?.rows[0]).toMatchObject({ group: 'SAMPLE Consultation', net: 25000 });
    const byDoctor = await Run('/reports/revenue?groupBy=doctor', 'admin');
    expect(byDoctor.sections[0]?.rows[0]).toMatchObject({ group: 'Dr. Sample One', net: 30050 });
  });

  it('degrades to "not available" when BIL has not registered its queries (US-RPT-003)', async () => {
    harness.Unregister('billing.revenueByDay');
    harness.Unregister('billing.outstandingInvoices');
    const revenue = await Run('/reports/revenue', 'admin');
    expect(revenue).toMatchObject({ available: false, sections: [], summary: [] });
    expect(revenue.unavailableNote).toContain('not available');
    expect((await Run('/reports/outstanding', 'billing_clerk')).available).toBe(false);
  });

  it('still shows revenue when only the payments-by-method query is missing', async () => {
    harness.Unregister('billing.paymentsByMethod');
    const report = await Run('/reports/revenue', 'admin');
    expect(report.available).toBe(true);
    expect(report.sections).toHaveLength(1);
  });

  it('lists outstanding invoices with ageing buckets, oldest first, and no patient identity (TC-RPT-006)', async () => {
    const report = await Run('/reports/outstanding?asOf=2026-11-16', 'billing_clerk');
    expect(report.sections[0]?.rows).toEqual([
      { invoiceNumber: 'INV-000002', issuedOn: '2026-08-01', ageDays: 107, bucket: 'Over 90 days', balance: 5000 },
      { invoiceNumber: 'INV-000001', issuedOn: '2026-11-10', ageDays: 6, bucket: '0-30 days', balance: 12000 },
    ]);
    expect(report.summary.slice(0, 2).map((item) => item.value)).toEqual([2, 17000]);
    expect(JSON.stringify(report)).not.toMatch(/patient/i);
  });

  it('pages the outstanding rows while the summary still covers every invoice (PERF-06)', async () => {
    const first = await Run('/reports/outstanding?asOf=2026-11-16&pageSize=1', 'billing_clerk');
    expect(first.sections[0]?.rows).toHaveLength(1);
    expect(first.sections[0]?.paging).toEqual({ page: 1, pageSize: 1, total: 2, hasMore: true });
    expect(first.summary.slice(0, 2).map((item) => item.value)).toEqual([2, 17000]);
    const second = await Run('/reports/outstanding?asOf=2026-11-16&pageSize=1&page=2', 'billing_clerk');
    expect(second.sections[0]?.rows[0]).toMatchObject({ invoiceNumber: 'INV-000001' });
    expect(second.sections[0]?.paging?.hasMore).toBe(false);
    const defaults = await Run('/reports/outstanding?asOf=2026-11-16', 'billing_clerk');
    expect(defaults.sections[0]?.paging).toEqual({ page: 1, pageSize: 50, total: 2, hasMore: false });
    for (const query of ['page=0', 'pageSize=0', 'pageSize=201', 'pageSize=x']) {
      expect((await Get(`/reports/outstanding?${query}`, 'admin')).status, query).toBe(400);
    }
  });

  it('BucketFor places the 30/31/90/91 day boundaries', () => {
    expect([30, 31, 60, 61, 90, 91].map(BucketFor)).toEqual([
      '0-30 days',
      '31-60 days',
      '31-60 days',
      '61-90 days',
      '61-90 days',
      'Over 90 days',
    ]);
  });

  it('denies revenue and outstanding to every role except admin and billing clerk (TC-RPT-007)', async () => {
    for (const role of ['nurse', 'doctor', 'receptionist', 'pharmacist']) {
      expect((await Get('/reports/revenue', role)).status).toBe(403);
      expect((await Get('/reports/outstanding', role)).status).toBe(403);
    }
    expect(harness.audit.some((event) => event.action === 'report.denied' && event.roleId === 'receptionist')).toBe(true);
  });
});

describe('US-RPT-004 stock status and expiry', () => {
  it('lists stock, low-stock flags and expired / near-expiry batches (AC-RPT-004-1, TC-RPT-008)', async () => {
    const report = await Run('/reports/stock', 'pharmacist');
    expect(report.summary.map((item) => item.value)).toEqual([2, 1, 1, 1]);
    expect(report.sections[0]?.rows[0]).toMatchObject({ name: 'SAMPLE Low', available: 4, status: 'Low stock' });
    expect(report.sections[1]?.rows.map((row) => row.status)).toEqual(['Expired', 'Near expiry']);
  });

  it('uses the INV near-expiry setting unless withinDays is given', async () => {
    harness.settings.set('inventory.nearExpiryDays', 45);
    await Run('/reports/stock', 'admin');
    expect(harness.calls.get('inventory.expiringBatches')?.[0]).toMatchObject({ withinDays: 45 });
    await Run('/reports/stock?withinDays=7', 'admin');
    expect(harness.calls.get('inventory.expiringBatches')?.[1]).toMatchObject({ withinDays: 7 });
    harness.settings.set('inventory.nearExpiryDays', 9999);
    await Run('/reports/stock', 'admin');
    expect(harness.calls.get('inventory.expiringBatches')?.[2]).toMatchObject({ withinDays: 30 });
  });

  it('degrades when INV queries are missing and rejects bad windows', async () => {
    harness.Unregister('inventory.stockStatus');
    expect((await Run('/reports/stock', 'admin')).available).toBe(false);
    expect((await Get('/reports/stock?withinDays=0', 'admin')).status).toBe(400);
    expect((await Get('/reports/stock?withinDays=366', 'admin')).status).toBe(400);
  });

  it('is limited to admin and pharmacist', async () => {
    for (const role of ['doctor', 'receptionist', 'billing_clerk', 'nurse']) {
      expect((await Get('/reports/stock', role)).status).toBe(403);
    }
  });
});

describe('report catalogue', () => {
  it('lists only the reports of the role and marks export for admin', async () => {
    const admin = await Get('/reports', 'admin');
    expect(admin.body.data.map((entry: { name: string; canExport: boolean }) => [entry.name, entry.canExport])).toEqual([
      ['appointments', true],
      ['patients', true],
      ['revenue', true],
      ['outstanding', true],
      ['stock', true],
    ]);
    const doctor = await Get('/reports', 'doctor');
    expect(doctor.body.data.map((entry: { name: string }) => entry.name)).toEqual(['appointments']);
    expect(doctor.body.data[0].canExport).toBe(false);
  });
});
