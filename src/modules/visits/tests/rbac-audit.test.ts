import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import { manifest } from '../module-factory';
import { ActionsOf, CreateHarness, ROLE_PERMISSIONS, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

const ID = '00000000-0000-4000-8000-0000000000aa';

interface RouteCase {
  method: 'get' | 'post' | 'patch' | 'delete';
  path: string;
  permission: string;
  body?: object;
}

const ROUTES: RouteCase[] = [
  { method: 'post', path: '/visits', permission: 'visits.start', body: { appointmentId: 'a' } },
  { method: 'get', path: '/visits', permission: 'visits.read' },
  { method: 'get', path: `/visits/${ID}`, permission: 'visits.read' },
  { method: 'patch', path: `/visits/${ID}`, permission: 'visits.write', body: { plan: 'x' } },
  { method: 'post', path: `/visits/${ID}/complete`, permission: 'visits.write' },
  { method: 'get', path: `/patients/${ID}/visits`, permission: 'visits.read' },
  { method: 'post', path: `/visits/${ID}/vitals`, permission: 'vitals.write', body: { heartRateBpm: 70 } },
  { method: 'get', path: '/icd10?q=a', permission: 'diagnoses.write' },
  { method: 'get', path: `/visits/${ID}/diagnoses`, permission: 'visits.read' },
  { method: 'post', path: `/visits/${ID}/diagnoses`, permission: 'diagnoses.write', body: { icd10Code: 'I10' } },
  { method: 'post', path: `/visits/${ID}/diagnoses/${ID}/primary`, permission: 'diagnoses.write' },
  { method: 'delete', path: `/visits/${ID}/diagnoses/${ID}`, permission: 'diagnoses.write' },
  { method: 'post', path: `/visits/${ID}/notes`, permission: 'notes.write', body: { body: 'x' } },
  { method: 'patch', path: `/notes/${ID}`, permission: 'notes.write', body: { body: 'x' } },
  { method: 'post', path: `/notes/${ID}/sign`, permission: 'notes.sign' },
  { method: 'get', path: `/notes/${ID}/addenda`, permission: 'visits.read' },
  { method: 'post', path: `/notes/${ID}/addenda`, permission: 'notes.addendum', body: { body: 'x', reason: 'y' } },
];

function Send(route: RouteCase, role?: string) {
  const test = request(harness.app)[route.method](`/api/v1${route.path}`);
  if (role) test.set('x-test-role', role);
  return route.body ? test.send(route.body) : test;
}

const LABELLED = ROUTES.map((route) => [`${route.method.toUpperCase()} ${route.path}`, route] as const);

describe('RBAC (G-13, G-32)', () => {
  it('every route declares a permission (FindUnauthorizedRoutes is clean)', () => {
    expect(FindUnauthorizedRoutes(harness.module.router)).toEqual([]);
  });

  it('the permissions used by routes equal the manifest permissions', () => {
    const used = new Set(ROUTES.map((route) => route.permission));
    expect([...used].sort()).toEqual([...manifest.permissions].sort());
  });

  it.each(LABELLED)('%s: 401 without a session', async (_label, route) => {
    expect((await Send(route)).status).toBe(401);
  });

  it.each(LABELLED)('%s: 403 for every role lacking the permission, and the denial is audited (TC-AUT-031)', async (_label, route) => {
    for (const role of Object.keys(ROLE_PERMISSIONS)) {
      if (ROLE_PERMISSIONS[role]?.includes(route.permission)) continue;
      harness.audit.length = 0;
      expect((await Send(route, role)).status, `${role} on ${route.path}`).toBe(403);
      expect(ActionsOf(harness)).toContain('rbac.denied');
    }
  });

  it('receptionist, billing clerk and pharmacist cannot read visit history (TC-VIS-018, AC-VIS-006-2) (TC-VIS-023)', async () => {
    for (const role of ['receptionist', 'billing', 'pharmacist']) {
      expect((await Send({ method: 'get', path: '/patients/patient-1/visits', permission: 'visits.read' }, role)).status).toBe(403);
    }
  });

  it('a role holding the permission is not blocked by RBAC (TC-AUT-030)', async () => {
    for (const route of ROUTES) {
      const holder = Object.keys(ROLE_PERMISSIONS).find((role) => ROLE_PERMISSIONS[role]?.includes(route.permission)) as string;
      expect((await Send(route, holder)).status, route.path).not.toBe(403);
    }
  });
});
