import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import { manifest } from '..';
import { CreateHarness, UNKNOWN_ID, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

interface RouteCase {
  method: 'get' | 'post' | 'patch';
  path: string;
  permission: string;
  body?: object;
}

const ROUTES: RouteCase[] = [
  { method: 'get', path: '/services', permission: 'billing.read' },
  { method: 'post', path: '/services', permission: 'catalogue.manage', body: { code: 'AB', name: 'x', priceCents: 1 } },
  { method: 'get', path: `/services/${UNKNOWN_ID}`, permission: 'billing.read' },
  { method: 'patch', path: `/services/${UNKNOWN_ID}`, permission: 'catalogue.manage', body: { name: 'x' } },
  { method: 'post', path: '/invoices', permission: 'invoices.create', body: { patientId: UNKNOWN_ID } },
  { method: 'get', path: '/invoices', permission: 'billing.read' },
  { method: 'get', path: `/invoices/${UNKNOWN_ID}`, permission: 'billing.read' },
  { method: 'patch', path: `/invoices/${UNKNOWN_ID}`, permission: 'invoices.create', body: { discountCents: 0 } },
  { method: 'post', path: `/invoices/${UNKNOWN_ID}/issue`, permission: 'invoices.issue' },
  { method: 'post', path: `/invoices/${UNKNOWN_ID}/void`, permission: 'invoices.void', body: { reason: 'x' } },
  { method: 'post', path: `/invoices/${UNKNOWN_ID}/payments`, permission: 'payments.record', body: { method: 'cash', amountCents: 1 } },
  { method: 'get', path: `/invoices/${UNKNOWN_ID}/print`, permission: 'billing.print' },
  { method: 'post', path: `/payments/${UNKNOWN_ID}/refunds`, permission: 'refunds.request', body: { amountCents: 1, reason: 'abc' } },
  { method: 'get', path: '/refunds', permission: 'refunds.approve' },
  { method: 'post', path: `/refunds/${UNKNOWN_ID}/approve`, permission: 'refunds.approve', body: {} },
  { method: 'post', path: `/refunds/${UNKNOWN_ID}/reject`, permission: 'refunds.approve', body: {} },
];

function Send(route: RouteCase, role?: string) {
  const test = request(harness.app)[route.method](`/api/v1${route.path}`);
  if (role) test.set('x-test-role', role);
  return route.body ? test.send(route.body) : test;
}

const LABELLED = ROUTES.map((route) => [`${route.method.toUpperCase()} ${route.path}`, route] as const);

describe('RBAC (G-13): deny by default on every BIL route', () => {
  it('has no route without Authorize/RequireSession', () => {
    expect(FindUnauthorizedRoutes(harness.module.router)).toEqual([]);
  });

  it('uses exactly the permissions of the manifest', () => {
    expect([...new Set(ROUTES.map((route) => route.permission))].sort()).toEqual([...manifest.permissions].sort());
  });

  it.each(LABELLED)('%s answers 401 without a session', async (_label, route) => {
    expect((await Send(route)).status).toBe(401);
  });

  it.each(LABELLED)('%s answers 403 for a role without the permission and audits the denial', async (_label, route) => {
    const before = harness.audit.length;
    const response = await Send(route, 'nurse');
    expect(response.status).toBe(403);
    expect(harness.audit.length).toBe(before + 1);
    expect(harness.audit.at(-1)).toMatchObject({ action: 'rbac.denied', outcome: 'denied' });
  });

  it('follows the matrix: admin cannot create, issue or take payments; clerk cannot approve refunds or manage the catalogue', async () => {
    const adminForbidden = ['invoices.create', 'invoices.issue', 'payments.record', 'refunds.request'];
    for (const route of ROUTES.filter((entry) => adminForbidden.includes(entry.permission))) {
      expect((await Send(route, 'admin')).status).toBe(403);
    }
    for (const route of ROUTES.filter((entry) => ['catalogue.manage', 'refunds.approve'].includes(entry.permission))) {
      expect((await Send(route, 'clerk')).status).toBe(403);
    }
  });

  it('lets the permitted role through every route it owns (no 401/403)', async () => {
    const owner: Record<string, string> = { clerk: 'clerk', admin: 'admin' };
    for (const route of ROUTES) {
      const role = ['catalogue.manage', 'refunds.approve'].includes(route.permission) ? owner.admin : owner.clerk;
      expect([401, 403]).not.toContain((await Send(route, role as string)).status);
    }
  });
});
