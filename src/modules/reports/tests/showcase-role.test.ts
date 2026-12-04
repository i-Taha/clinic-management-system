import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { CanOpenReport, ROLE_WIDGETS, WidgetsForRole } from '../service/report-access';
import { IsDoctorScoped, WIDGET_BUILDERS } from '../service/dashboard-widgets';
import type { DashboardView, ReportResult } from '../types/report-types';
import { CreateHarness, RegisterAllQueries, RegisterBillingQueries, ROLE_PERMISSIONS, type Harness } from './test-harness';

const REPORTS = ['appointments', 'patients', 'revenue', 'outstanding', 'stock'] as const;
let harness: Harness;

beforeEach(() => {
  // CHG-014: the demo-only showcase role holds every permission (the harness maps role to permissions).
  ROLE_PERMISSIONS.showcase = ['reports.view', 'reports.export'];
  harness = CreateHarness();
  RegisterAllQueries(harness);
  RegisterBillingQueries(harness);
});

describe('CHG-014 showcase role in reports and dashboards', () => {
  it('lists every report and may open each one', async () => {
    const list = await request(harness.app).get('/api/v1/reports').set('x-test-role', 'showcase');
    expect(list.status).toBe(200);
    expect((list.body.data as Array<{ name: string }>).map((item) => item.name).sort()).toEqual([...REPORTS].sort());
    for (const name of REPORTS) {
      expect(CanOpenReport('showcase', name)).toBe(true);
      const response = await request(harness.app).get(`/api/v1/reports/${name}`).set('x-test-role', 'showcase');
      expect(response.status, name).toBe(200);
      expect((response.body.data as ReportResult).available).toBe(true);
    }
  });

  it('shows every dashboard widget the system can build', async () => {
    expect(new Set(WidgetsForRole('showcase'))).toEqual(new Set(Object.keys(WIDGET_BUILDERS)));
    const response = await request(harness.app).get('/api/v1/dashboard').set('x-test-role', 'showcase');
    expect(response.status).toBe(200);
    const view = response.body.data as DashboardView;
    expect(view.roleId).toBe('showcase');
    expect(view.widgets.map((widget) => widget.id).sort()).toEqual(Object.keys(WIDGET_BUILDERS).sort());
  });

  it('caches the dashboard per user (user-dependent widgets) and leaves the other roles unchanged', () => {
    expect(IsDoctorScoped('showcase')).toBe(true);
    expect(IsDoctorScoped('doctor')).toBe(true);
    expect(IsDoctorScoped('admin')).toBe(false);
    expect(ROLE_WIDGETS.get('admin')).toEqual(['todayAppointments', 'patientsTotal', 'revenueToday', 'lowStock', 'auditAlerts']);
    expect(CanOpenReport('nurse', 'revenue')).toBe(false);
  });
});
