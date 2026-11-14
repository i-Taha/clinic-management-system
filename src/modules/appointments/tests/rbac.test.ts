import type { Router } from 'express';
import { describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import manifestJson from '../module.manifest.json';
import { As, At, BookDirect, CreateAptKit, ROLE_PERMISSIONS, TOMORROW } from './helpers/apt-test-kit';

interface RouteSpec {
  method: 'get' | 'post' | 'put' | 'delete';
  path: (kit: ReturnType<typeof CreateAptKit>, ids: { doctor: string; appointment: string }) => string;
  permission: string;
  body?: (ids: { doctor: string; patient: string }) => object;
}

const ROUTES: RouteSpec[] = [
  { method: 'get', path: (_kit, ids) => `/doctors/${ids.doctor}/schedule`, permission: 'appointments.read' },
  { method: 'put', path: (_kit, ids) => `/doctors/${ids.doctor}/schedule`, permission: 'schedules.manage', body: () => [] },
  { method: 'get', path: (_kit, ids) => `/doctors/${ids.doctor}/time-off`, permission: 'schedules.manage' },
  {
    method: 'post',
    path: (_kit, ids) => `/doctors/${ids.doctor}/time-off`,
    permission: 'schedules.manage',
    body: () => ({ startsAt: At(TOMORROW, '09:00'), endsAt: At(TOMORROW, '10:00') }),
  },
  {
    method: 'delete',
    path: (_kit, ids) => `/doctors/${ids.doctor}/time-off/6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11`,
    permission: 'schedules.manage',
  },
  { method: 'get', path: (_kit, ids) => `/doctors/${ids.doctor}/slots?date=${TOMORROW}`, permission: 'appointments.read' },
  { method: 'get', path: () => '/appointments', permission: 'appointments.read' },
  {
    method: 'post',
    path: () => '/appointments',
    permission: 'appointments.book',
    body: (ids) => ({ patientId: ids.patient, doctorId: ids.doctor, startAt: At(TOMORROW, '09:00') }),
  },
  { method: 'get', path: (_kit, ids) => `/appointments/${ids.appointment}`, permission: 'appointments.read' },
  {
    method: 'post',
    path: (_kit, ids) => `/appointments/${ids.appointment}/reschedule`,
    permission: 'appointments.book',
    body: () => ({ startAt: At(TOMORROW, '10:00') }),
  },
  {
    method: 'post',
    path: (_kit, ids) => `/appointments/${ids.appointment}/cancel`,
    permission: 'appointments.cancel',
    body: () => ({ reason: 'x' }),
  },
  { method: 'post', path: (_kit, ids) => `/appointments/${ids.appointment}/check-in`, permission: 'queue.manage', body: () => ({}) },
  { method: 'post', path: (_kit, ids) => `/appointments/${ids.appointment}/no-show`, permission: 'queue.manage', body: () => ({}) },
  {
    method: 'post',
    path: () => '/walk-ins',
    permission: 'queue.manage',
    body: (ids) => ({ patientId: ids.patient, doctorId: ids.doctor }),
  },
  { method: 'get', path: () => '/queue', permission: 'appointments.read' },
];

describe('RBAC (G-13, TC-SEC RBAC coverage)', () => {
  it('every route declares a permission (FindUnauthorizedRoutes is empty)', () => {
    const kit = CreateAptKit();
    expect(FindUnauthorizedRoutes(kit.module.router as Router)).toEqual([]);
  });

  it('the route table above covers every route of the router', () => {
    const kit = CreateAptKit();
    const stack = (kit.module.router as unknown as { stack: Array<{ route?: { path: string; methods: object } }> }).stack;
    const routeCount = stack.filter((layer) => layer.route).reduce((sum, layer) => sum + Object.keys(layer.route?.methods ?? {}).length, 0);
    expect(routeCount).toBe(ROUTES.length);
  });

  it('every route answers 401 without a session', async () => {
    const kit = CreateAptKit();
    const doctor = kit.doctorIds[0] as string;
    const patient = kit.AddPatient();
    const appointment = '6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11';
    for (const route of ROUTES) {
      const base = As(kit, '');
      const request = base[route.method](route.path(kit, { doctor, appointment }));
      const response = await request.unset('x-test-role').send(route.body?.({ doctor, patient: patient.id }));
      expect(response.status, `${route.method} ${route.path(kit, { doctor, appointment })}`).toBe(401);
    }
  });

  it('every route x every role lacking the permission returns 403 and writes an rbac.denied audit row', async () => {
    const kit = CreateAptKit();
    const doctor = kit.doctorIds[0] as string;
    const patient = kit.AddPatient();
    const appointment = '6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11';
    let checked = 0;
    for (const route of ROUTES) {
      for (const [role, permissions] of Object.entries(ROLE_PERMISSIONS)) {
        if (permissions.includes(route.permission)) continue;
        kit.audits.length = 0;
        const response = await As(kit, role)[route.method](route.path(kit, { doctor, appointment })).send(route.body?.({ doctor, patient: patient.id }));
        expect(response.status, `${role} ${route.method} ${route.path(kit, { doctor, appointment })}`).toBe(403);
        expect(kit.audits.map((entry) => entry.event.action)).toEqual(['rbac.denied']);
        checked += 1;
      }
    }
    expect(checked).toBe(56);
  });

  it('roles holding the permission are not denied (never 401/403)', async () => {
    const kit = CreateAptKit();
    const doctor = kit.doctorIds[0] as string;
    const patient = kit.AddPatient();
    kit.OpenDoctor(doctor);
    const appointment = BookDirect(kit, patient.id, doctor, TOMORROW, '09:15');
    for (const route of ROUTES) {
      for (const [role, permissions] of Object.entries(ROLE_PERMISSIONS)) {
        if (!permissions.includes(route.permission)) continue;
        const response = await As(kit, role)[route.method](route.path(kit, { doctor, appointment })).send(route.body?.({ doctor, patient: patient.id }));
        expect([401, 403], `${role} ${route.method} ${route.path(kit, { doctor, appointment })}`).not.toContain(response.status);
      }
    }
  });

  it('the matrix used here equals the manifest permissions and security-design section 4', () => {
    expect([...manifestJson.permissions].sort()).toEqual(
      ['appointments.book', 'appointments.cancel', 'appointments.read', 'queue.manage', 'schedules.manage'],
    );
    expect(ROLE_PERMISSIONS.receptionist).toEqual(['appointments.read', 'appointments.book', 'appointments.cancel', 'queue.manage']);
    expect(ROLE_PERMISSIONS.admin).toEqual(['appointments.read', 'appointments.cancel', 'schedules.manage']);
    expect(ROLE_PERMISSIONS.billing_clerk).toEqual([]);
  });
});
