import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import * as publicInterface from '..';
import { DASHBOARD_TTL_MS } from '../service/dashboard-service';
import type { DashboardView, Widget } from '../types/report-types';
import {
  CreateHarness,
  RegisterAllQueries,
  RegisterBillingQueries,
  UserIdFor,
  type Harness,
} from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
  RegisterAllQueries(harness);
  RegisterBillingQueries(harness);
});

async function GetDashboard(role: string): Promise<DashboardView> {
  const response = await request(harness.app).get('/api/v1/dashboard').set('x-test-role', role);
  expect(response.status).toBe(200);
  return response.body.data as DashboardView;
}

function Find(view: DashboardView, id: string): Widget {
  const widget = view.widgets.find((item) => item.id === id);
  if (!widget) throw new Error(`widget ${id} missing`);
  return widget;
}

describe('US-RPT-001 role-based dashboards (AC-RPT-001-1, TC-RPT-001)', () => {
  const EXPECTED: Record<string, string[]> = Object.fromEntries([
    ['admin', ['todayAppointments', 'patientsTotal', 'revenueToday', 'lowStock', 'auditAlerts']],
    ['doctor', ['myQueue', 'myAppointments', 'myOpenVisits', 'myPrescriptionsToday']],
    ['receptionist', ['todayAppointments', 'waitingQueue', 'newPatientsToday']],
    ['billing_clerk', ['outstandingInvoices', 'revenueToday', 'paymentsByMethod']],
    ['pharmacist', ['pendingDispense', 'lowStock', 'nearExpiry']],
  ]);

  it.each(Object.entries(EXPECTED))('%s sees exactly its own widgets', async (role, ids) => {
    const view = await GetDashboard(role);
    expect(view.widgets.map((widget) => widget.id)).toEqual(ids);
    expect(view.roleId).toBe(role);
  });

  it('computes values from the owning modules queries', async () => {
    const admin = await GetDashboard('admin');
    expect(Find(admin, 'patientsTotal').value).toBe(38);
    expect(Find(admin, 'revenueToday')).toMatchObject({ value: 20050, valueKind: 'money', available: true });
    expect(Find(admin, 'lowStock')).toMatchObject({ value: 1, items: [{ label: 'SAMPLE Low', value: 4 }] });
    const reception = await GetDashboard('receptionist');
    expect(Find(reception, 'waitingQueue').value).toBe(2);
    expect(Find(reception, 'todayAppointments').value).toBe(7);
    const billing = await GetDashboard('billing_clerk');
    expect(Find(billing, 'outstandingInvoices')).toMatchObject({ value: 17000, valueKind: 'money' });
  });

  it('shows "not available" for widgets whose query is missing instead of failing (RX, BIL, AUD absent)', async () => {
    harness.Unregister('billing.revenueByDay');
    const admin = await GetDashboard('admin');
    expect(Find(admin, 'revenueToday')).toMatchObject({ available: false, value: null });
    expect(Find(admin, 'revenueToday').unavailableNote).toContain('not available');
    expect(Find(admin, 'auditAlerts').available).toBe(false);
    expect(Find(admin, 'patientsTotal').available).toBe(true);
    const pharmacist = await GetDashboard('pharmacist');
    expect(Find(pharmacist, 'pendingDispense').available).toBe(false);
    expect(Find(pharmacist, 'lowStock').available).toBe(true);
  });

  it('degrades a widget whose query throws or returns an unexpected shape', async () => {
    harness.Register('patients.totals', () => {
      throw new Error('boom');
    });
    harness.Register('patients.registeredByDay', () => 'garbage');
    expect(Find(await GetDashboard('admin'), 'patientsTotal').available).toBe(false);
    expect(Find(await GetDashboard('receptionist'), 'newPatientsToday').available).toBe(false);
  });

  it('scopes doctor widgets to the own staff profile and never to another doctor', async () => {
    const view = await GetDashboard('doctor');
    expect(Find(view, 'myQueue')).toMatchObject({ value: 2, available: true });
    const params = harness.calls.get('appointments.countByStatus') ?? [];
    expect(params.length).toBeGreaterThan(0);
    expect(params.every((entry) => entry.doctorId === 'doc-profile-1')).toBe(true);
    expect(Find(view, 'myOpenVisits').value).toBe(1);
  });

  it('flags doctor widgets unavailable when the doctor profile cannot be resolved', async () => {
    harness.Unregister('staff.doctorNames');
    const view = await GetDashboard('doctor');
    expect(Find(view, 'myQueue').available).toBe(false);
    expect(harness.calls.get('appointments.countByStatus')).toBeUndefined();
  });

  it('GetDashboard(role, userId) from the public interface returns the same view', () => {
    const view = publicInterface.GetDashboard('receptionist', UserIdFor('receptionist'));
    expect(view.widgets).toHaveLength(3);
  });
});

describe('dashboard cache (30 s) and event invalidation', () => {
  it('serves the second call from cache without re-running queries', async () => {
    const first = await GetDashboard('receptionist');
    const runs = harness.calls.get('appointments.countByStatus')?.length ?? 0;
    const second = await GetDashboard('receptionist');
    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(harness.calls.get('appointments.countByStatus')?.length).toBe(runs);
  });

  it('recomputes after the 30 s TTL (boundary: still cached at TTL - 1 ms)', async () => {
    await GetDashboard('receptionist');
    harness.clock.Advance(DASHBOARD_TTL_MS - 1);
    expect((await GetDashboard('receptionist')).cached).toBe(true);
    harness.clock.Advance(1);
    expect((await GetDashboard('receptionist')).cached).toBe(false);
  });

  it('keeps doctor dashboards separate per user and shares the others per role', async () => {
    await GetDashboard('doctor');
    const response = await request(harness.app).get('/api/v1/dashboard').set('x-test-role', 'doctor');
    expect(response.body.data.cached).toBe(true);
    expect((await GetDashboard('pharmacist')).cached).toBe(false);
  });

  it.each(['PatientRegistered', 'AppointmentBooked', 'PaymentRecorded', 'StockLow', 'VisitCompleted'] as const)(
    '%s invalidates cached dashboards',
    async (event) => {
      await GetDashboard('receptionist');
      expect((await GetDashboard('receptionist')).cached).toBe(true);
      const payloads = {
        PatientRegistered: { patientId: 'p' },
        AppointmentBooked: { appointmentId: 'a', patientId: 'p', doctorId: 'd' },
        PaymentRecorded: { paymentId: 'x', invoiceId: 'i' },
        StockLow: { itemId: 'i' },
        VisitCompleted: { visitId: 'v', patientId: 'p', appointmentId: null },
      } as const;
      harness.Publish(event, payloads[event] as never);
      expect((await GetDashboard('receptionist')).cached).toBe(false);
    },
  );

  it('subscribes to every event the manifest declares', () => {
    const subscribed = new Set(harness.module.subscriptions?.map((subscription) => subscription.event));
    expect([...subscribed].sort()).toEqual([...publicInterface.manifest.eventsConsumed].sort());
  });
});

describe('widget access (AC-RPT-001-2, TC-RPT-002)', () => {
  it('returns one widget to a role that owns it', async () => {
    const response = await request(harness.app).get('/api/v1/dashboard/widgets/lowStock').set('x-test-role', 'pharmacist');
    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe('lowStock');
  });

  it('answers 403 and audits when the role does not own the widget (receptionist -> revenue)', async () => {
    const response = await request(harness.app).get('/api/v1/dashboard/widgets/revenueToday').set('x-test-role', 'receptionist');
    expect(response.status).toBe(403);
    expect(harness.audit.at(-1)).toMatchObject({ action: 'report.denied', outcome: 'denied', entityId: 'revenueToday' });
    expect(harness.calls.get('billing.revenueByDay')).toBeUndefined();
  });

  it('answers 403 for the nurse (no reports.view) and 401 without a session', async () => {
    expect((await request(harness.app).get('/api/v1/dashboard').set('x-test-role', 'nurse')).status).toBe(403);
    expect((await request(harness.app).get('/api/v1/dashboard')).status).toBe(401);
  });

  it('rejects an unknown widget id for a role without it, and a malformed id with 400', async () => {
    expect((await request(harness.app).get('/api/v1/dashboard/widgets/nope').set('x-test-role', 'admin')).status).toBe(403);
    const long = 'x'.repeat(60);
    expect((await request(harness.app).get(`/api/v1/dashboard/widgets/${long}`).set('x-test-role', 'admin')).status).toBe(400);
  });
});
