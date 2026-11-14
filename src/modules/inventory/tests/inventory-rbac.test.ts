import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import { manifest } from '..';
import { CreateHarness, InsertItem, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

const ID = '00000000-0000-4000-8000-0000000000aa';

interface RouteCase {
  method: 'get' | 'post' | 'patch';
  path: string;
  permission: string;
  body?: object;
}

const ROUTES: RouteCase[] = [
  { method: 'get', path: '/inventory/items', permission: 'inventory.read' },
  { method: 'post', path: '/inventory/items', permission: 'inventory.manage', body: { sku: 'a', name: 'b', category: 'supply', unit: 'u' } },
  { method: 'get', path: `/inventory/items/${ID}`, permission: 'inventory.read' },
  { method: 'patch', path: `/inventory/items/${ID}`, permission: 'inventory.manage', body: { name: 'x' } },
  { method: 'get', path: `/inventory/items/${ID}/batches`, permission: 'inventory.read' },
  { method: 'post', path: `/inventory/items/${ID}/batches`, permission: 'inventory.manage', body: { batchNumber: 'b', expiryDate: '2999-01-01', quantity: 1 } },
  { method: 'post', path: '/inventory/stock/adjust', permission: 'inventory.manage', body: { batchId: ID, quantityDelta: 1, reason: 'r' } },
  { method: 'get', path: '/inventory/movements', permission: 'inventory.read' },
  { method: 'get', path: '/inventory/alerts', permission: 'inventory.read' },
  { method: 'get', path: '/dispensations/worklist', permission: 'inventory.dispense' },
  { method: 'post', path: '/dispensations', permission: 'inventory.dispense', body: { prescriptionLineId: 'l', quantity: 1 } },
];

function Send(route: RouteCase, role?: string) {
  const test = request(harness.app)[route.method](`/api/v1${route.path}`);
  if (role) test.set('x-test-role', role);
  return route.body ? test.send(route.body) : test;
}

describe('RBAC (G-13): deny by default on every INV route', () => {
  it('has no route without Authorize/RequireSession', () => {
    expect(FindUnauthorizedRoutes(harness.module.router)).toEqual([]);
  });

  it('declares exactly the permissions of the manifest', () => {
    const used = new Set(ROUTES.map((route) => route.permission));
    expect([...used].sort()).toEqual([...manifest.permissions].sort());
  });

  it.each(ROUTES.map((route) => [`${route.method.toUpperCase()} ${route.path}`, route] as const))(
    '%s answers 401 without a session',
    async (_label, route) => {
      expect((await Send(route)).status).toBe(401);
    },
  );

  it.each(ROUTES.map((route) => [`${route.method.toUpperCase()} ${route.path}`, route] as const))(
    '%s answers 403 for a role without the permission and audits the denial',
    async (_label, route) => {
      const before = harness.audit.length;
      const response = await Send(route, 'nurse');
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
      expect(harness.audit.length).toBe(before + 1);
      expect(harness.audit.at(-1)).toMatchObject({ action: 'rbac.denied', outcome: 'denied' });
    },
  );

  it('lets a doctor read the catalogue but not manage or dispense (permission matrix)', async () => {
    const itemId = InsertItem(harness);
    expect((await request(harness.app).get('/api/v1/inventory/items').set('x-test-role', 'doctor')).status).toBe(200);
    expect((await request(harness.app).get(`/api/v1/inventory/items/${itemId}`).set('x-test-role', 'doctor')).status).toBe(200);
    for (const route of ROUTES.filter((entry) => entry.permission !== 'inventory.read')) {
      expect((await Send(route, 'doctor')).status).toBe(403);
    }
  });

  it('lets a pharmacist reach every route (no 401/403)', async () => {
    for (const route of ROUTES) {
      const status = (await Send(route, 'pharmacist')).status;
      expect([401, 403]).not.toContain(status);
    }
  });
});
