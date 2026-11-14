import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import * as publicInterface from '..';
import { CreateHarness, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

interface RouteCase {
  method: 'get' | 'post';
  path: string;
  permission: string;
  body?: object;
}

const ROUTES: RouteCase[] = [
  { method: 'get', path: '/dashboard', permission: 'reports.view' },
  { method: 'get', path: '/dashboard/widgets/lowStock', permission: 'reports.view' },
  { method: 'get', path: '/reports', permission: 'reports.view' },
  { method: 'get', path: '/reports/appointments', permission: 'reports.view' },
  { method: 'get', path: '/reports/patients', permission: 'reports.view' },
  { method: 'get', path: '/reports/revenue', permission: 'reports.view' },
  { method: 'get', path: '/reports/outstanding', permission: 'reports.view' },
  { method: 'get', path: '/reports/stock', permission: 'reports.view' },
  { method: 'get', path: '/reports/stock/export?format=csv&reason=abcde', permission: 'reports.export' },
  { method: 'post', path: '/reports/stock/print', permission: 'reports.export', body: { reason: 'abcde' } },
];

function Send(route: RouteCase, role?: string) {
  const test = request(harness.app)[route.method](`/api/v1${route.path}`);
  if (role) test.set('x-test-role', role);
  return route.body ? test.send(route.body) : test;
}

describe('RBAC (G-13): deny by default on every RPT route', () => {
  it('has no route without Authorize/RequireSession', () => {
    expect(FindUnauthorizedRoutes(harness.module.router)).toEqual([]);
  });

  it('declares exactly the permissions of the manifest', () => {
    expect([...new Set(ROUTES.map((route) => route.permission))].sort()).toEqual([...publicInterface.manifest.permissions].sort());
  });

  it.each(ROUTES.map((route) => [`${route.method.toUpperCase()} ${route.path}`, route] as const))(
    '%s: 401 without a session, 403 for a role without the permission',
    async (_label, route) => {
      expect((await Send(route)).status).toBe(401);
      expect((await Send(route, 'nurse')).status).toBe(403);
      expect(harness.audit.some((event) => event.action === 'rbac.denied')).toBe(true);
    },
  );

  it('keeps export strictly to the holders of reports.export', async () => {
    for (const route of ROUTES.filter((item) => item.permission === 'reports.export')) {
      for (const role of ['doctor', 'receptionist', 'billing_clerk', 'pharmacist']) {
        expect((await Send(route, role)).status).toBe(403);
      }
    }
  });
});

describe('RPT public interface (index.ts contract)', () => {
  it('exports only the documented surface', () => {
    expect(Object.keys(publicInterface).sort()).toEqual(['CreateModule', 'GetDashboard', 'manifest']);
  });

  it('returns a ClinicModule with router, manifest, subscriptions and no provided ports', () => {
    expect(harness.module.code).toBe('RPT');
    expect(harness.module.manifest).toBe(publicInterface.manifest);
    expect(harness.module.router).toBeDefined();
    expect(harness.module.provides).toBeUndefined();
    expect(harness.module.subscriptions?.length).toBe(publicInterface.manifest.eventsConsumed.length);
  });

  it('GetDashboard fails clearly after Shutdown', () => {
    harness.module.Shutdown?.();
    expect(() => publicInterface.GetDashboard('admin', 'u')).toThrow(/not initialized/);
  });

  it('never reads foreign tables: RPT sources contain no SQL', async () => {
    const { readdirSync, readFileSync, statSync } = await import('node:fs');
    const { join, resolve } = await import('node:path');
    const root = resolve(process.cwd(), 'src', 'modules', 'reports');
    const files: string[] = [];
    const Walk = (dir: string): void => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) {
          if (entry !== 'tests' && entry !== 'ui') Walk(full);
        } else if (full.endsWith('.ts')) files.push(full);
      }
    };
    Walk(root);
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/\.prepare\(|\bSELECT\s|\bctx\.db\b/);
    }
  });
});
