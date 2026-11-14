import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import * as rx from '..';
import manifestJson from '../module.manifest.json';
import { CreateRxHarness, ROLE_PERMISSIONS, type RxHarness } from './helpers/rx-harness';

const ID = '6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10';
type Method = 'get' | 'post' | 'put' | 'patch';

/** Every RX route with the permission the API specification requires (plus the two documented additions). */
const ROUTES: Array<{ method: Method; path: string; permission: string }> = [
  { method: 'get', path: '/prescriptions/drugs?q=pa', permission: 'rx.write' },
  { method: 'post', path: '/prescriptions/check', permission: 'rx.write' },
  { method: 'post', path: '/prescriptions', permission: 'rx.write' },
  { method: 'get', path: '/prescriptions', permission: 'rx.read' },
  { method: 'get', path: `/prescriptions/${ID}`, permission: 'rx.read' },
  { method: 'get', path: `/prescriptions/${ID}/print`, permission: 'rx.print' },
  { method: 'patch', path: `/prescriptions/${ID}`, permission: 'rx.write' },
  { method: 'post', path: `/prescriptions/${ID}/issue`, permission: 'rx.write' },
  { method: 'post', path: `/prescriptions/${ID}/cancel`, permission: 'rx.write' },
  { method: 'get', path: `/visits/${ID}/prescriptions`, permission: 'rx.read' },
  { method: 'get', path: '/lab-orders/tests', permission: 'lab.order' },
  { method: 'post', path: '/lab-orders', permission: 'lab.order' },
  { method: 'get', path: '/lab-orders', permission: 'lab.read' },
  { method: 'put', path: `/lab-orders/${ID}/result`, permission: 'lab.result' },
  { method: 'post', path: `/lab-orders/${ID}/cancel`, permission: 'lab.order' },
];

let h: RxHarness;
beforeEach(() => {
  h = CreateRxHarness();
});

const call = (method: Method, path: string, role?: string) => {
  const test = request(h.app)[method](`/api/v1${path}`).send({});
  return role ? test.set('x-test-role', role) : test;
};

describe('RBAC (G-13)', () => {
  it('FindUnauthorizedRoutes is clean: every route declares Authorize()', () => {
    expect(FindUnauthorizedRoutes(h.module.router as never)).toEqual([]);
  });

  it('the route table covers every registered route', () => {
    const stack = (h.module.router as unknown as { stack: Array<{ route?: { path: string; methods: object } }> }).stack;
    const registered = stack
      .filter((layer) => layer.route)
      .flatMap((layer) =>
        Object.keys(layer.route?.methods ?? {}).map((method) => `${method} ${layer.route?.path.replace(':id', ID)}`),
      );
    const covered = ROUTES.map((route) => `${route.method} ${route.path.split('?')[0]}`);
    expect(registered.sort()).toEqual(covered.sort());
  });

  it.each(ROUTES)('$method $path answers 401 without a session', async ({ method, path }) => {
    expect((await call(method, path)).status).toBe(401);
  });

  it.each(ROUTES)('$method $path answers 403 to a role without $permission', async ({ method, path, permission }) => {
    const denied = Object.entries(ROLE_PERMISSIONS)
      .filter(([, permissions]) => !permissions.includes(permission))
      .map(([role]) => role);
    expect(denied.length).toBeGreaterThan(0);
    for (const role of denied) {
      const response = await call(method, path, role);
      expect(response.status, `${role} on ${method} ${path}`).toBe(403);
    }
    const denials = h.audits.filter((entry) => entry.event.outcome === 'denied');
    expect(denials.length).toBeGreaterThanOrEqual(denied.length);
  });

  it('Admin holds no clinical permission (security-design matrix)', () => {
    expect(ROLE_PERMISSIONS.admin).toEqual([]);
  });

  it('role matrix: nurse reads and enters results but cannot prescribe; pharmacist reads and prints only', async () => {
    expect((await call('post', '/prescriptions', 'nurse')).status).toBe(403);
    expect((await call('put', `/lab-orders/${ID}/result`, 'doctor')).status).toBe(403);
    expect((await call('post', '/lab-orders', 'nurse')).status).toBe(403);
    expect((await call('get', '/lab-orders', 'pharmacist')).status).toBe(403);
    expect((await call('get', `/prescriptions/${ID}`, 'pharmacist')).status).toBe(404);
    expect((await call('get', `/prescriptions/${ID}/print`, 'nurse')).status).toBe(403);
  });
});

describe('public interface (index.ts contract)', () => {
  it('exports only the documented surface', () => {
    expect(Object.keys(rx).sort()).toEqual(['CreateModule', 'manifest']);
  });

  it('returns a ClinicModule providing prescriptionReader and prescriptionDispenseCallback', () => {
    expect(h.module.code).toBe('RX');
    expect(h.module.manifest).toBe(rx.manifest);
    expect(Object.keys(h.module.provides ?? {}).sort()).toEqual(['prescriptionDispenseCallback', 'prescriptionReader']);
    expect(typeof h.module.provides?.prescriptionReader?.ListIssuedLinesForDispense).toBe('function');
    expect(typeof h.module.provides?.prescriptionReader?.GetPrescriptionLineForDispense).toBe('function');
    expect(h.module.subscriptions?.map((subscription) => subscription.event)).toEqual(['DispensationRecorded']);
  });

  it('manifest matches the specification (permissions, events, prefixes) and every route permission is declared', () => {
    expect(manifestJson.code).toBe('RX');
    expect(manifestJson.permissions).toEqual(['rx.read', 'rx.write', 'rx.print', 'lab.order', 'lab.result', 'lab.read']);
    expect(manifestJson.eventsEmitted).toEqual(['PrescriptionIssued', 'PrescriptionCancelled', 'LabResulted']);
    expect(manifestJson.eventsConsumed).toEqual(['DispensationRecorded']);
    for (const route of ROUTES) expect(manifestJson.permissions).toContain(route.permission);
    for (const item of manifestJson.ui.navItems) expect(manifestJson.permissions).toContain(item.permission);
  });

  it('Shutdown clears module state without throwing', async () => {
    await expect(Promise.resolve(h.module.Shutdown?.())).resolves.toBeUndefined();
  });
});
