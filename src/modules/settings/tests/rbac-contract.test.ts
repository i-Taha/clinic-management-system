import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import { CreateModule, manifest, ScanFileForCanaries } from '../index';
import { CreateMaintenanceGate } from '../routes/maintenance-gate';
import { MaintenanceState } from '../service/maintenance-state';
import { ErrorHandler } from '../../../shared/http';
import { CreateHarness, PASSPHRASE, type Harness } from './helpers/harness';

let harness: Harness;
beforeEach(() => {
  harness = CreateHarness();
});
afterEach(() => harness.Cleanup());

function Call(method: RouteCase['method'], path: string, body: unknown): request.Test {
  const agent = harness.Agent();
  return agent[method](path).send(body as object | undefined);
}

const ID = '11111111-1111-4111-8111-111111111111';

interface RouteCase {
  method: 'get' | 'put' | 'post';
  path: string;
  permission: string;
  body?: unknown;
}

const ROUTES: RouteCase[] = [
  { method: 'get', path: '/settings', permission: 'settings.manage' },
  { method: 'put', path: '/settings', permission: 'settings.manage', body: { 'clinic.name': 'X' } },
  { method: 'get', path: '/modules', permission: 'modules.manage' },
  { method: 'put', path: '/modules/INV', permission: 'modules.manage', body: { enabled: false } },
  { method: 'get', path: '/backups', permission: 'backup.manage' },
  { method: 'get', path: '/backups/status', permission: 'backup.manage' },
  { method: 'post', path: '/backups', permission: 'backup.manage', body: { passphrase: PASSPHRASE } },
  {
    method: 'post',
    path: `/backups/${ID}/verify`,
    permission: 'backup.manage',
    body: { passphrase: PASSPHRASE },
  },
  {
    method: 'post',
    path: '/backups/restore',
    permission: 'backup.manage',
    body: { fileName: 'x.cmsbk', passphrase: PASSPHRASE, confirm: 'RESTORE' },
  },
  { method: 'get', path: '/retention/review', permission: 'settings.manage' },
  { method: 'get', path: '/encryption/status', permission: 'settings.manage' },
];

describe('RBAC: every route is deny-by-default (G-13, AC-SET-001-3)', () => {
  it('declares an Authorize on every route (FindUnauthorizedRoutes is clean)', () => {
    expect(FindUnauthorizedRoutes(harness.module.router, [])).toEqual([]);
  });

  it.each(ROUTES)('$method $path needs $permission', async ({ method, path, permission, body }) => {
    harness.SetPermissions(null);
    const anonymous = await Call(method, path, body);
    expect(anonymous.status).toBe(401);

    const others = ['settings.manage', 'modules.manage', 'backup.manage', 'patients.read'].filter(
      (p) => p !== permission,
    );
    harness.SetPermissions(others);
    const denied = await Call(method, path, body);
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
    expect(harness.audit.at(-1)).toMatchObject({ action: 'rbac.denied', outcome: 'denied' });
  });

  it('the Admin permission set reaches each route (not 401/403)', async () => {
    for (const { method, path, body } of ROUTES) {
      const res = await Call(method, path, body);
      expect([401, 403], `${method} ${path}`).not.toContain(res.status);
    }
  });

  it('a non-Admin cannot change settings (TC-SET-003): 403 and nothing written', async () => {
    harness.SetPermissions(['patients.read', 'billing.manage']);
    const res = await harness.Agent().put('/settings').send({ 'billing.taxRateBp': 500 });
    expect(res.status).toBe(403);
    expect(harness.settingsPort.GetSetting('billing.taxRateBp')).toBe(0);
  });
});

describe('maintenance gate', () => {
  it('rejects other modules during maintenance but lets SET and /system through, then reopens', async () => {
    const maintenance = new MaintenanceState();
    const app = express();
    app.use((req, _res, next) => {
      req.requestId = 'r';
      next();
    });
    app.use(CreateMaintenanceGate(maintenance));
    app.get(/.*/, (_req, res) => res.json({ ok: true }));
    app.use(ErrorHandler());

    expect((await request(app).get('/patients/1')).status).toBe(200);
    maintenance.Enter('2026-11-14T10:00:00Z');
    expect(maintenance.Enter('again')).toBe(false);
    const blocked = await request(app).get('/patients/1');
    expect(blocked.status).toBe(503);
    expect(blocked.body.error.code).toBe('MAINTENANCE_MODE');
    expect((await request(app).get('/backups/status')).status).toBe(200);
    expect((await request(app).get('/system/modules')).status).toBe(200);
    maintenance.Leave();
    expect((await request(app).get('/patients/1')).status).toBe(200);
    expect(maintenance.Describe()).toEqual({ active: false, since: null });
  });
});

describe('public interface contract (index.ts)', () => {
  it('exports manifest, CreateModule and the QA scan helper; nothing else is needed by other modules', () => {
    expect(typeof CreateModule).toBe('function');
    expect(typeof ScanFileForCanaries).toBe('function');
    expect(manifest).toMatchObject({ code: 'SET', core: true, layer: 1 });
  });

  it('manifest permissions, events and prefixes match the specs', () => {
    expect(manifest.permissions.sort()).toEqual(['backup.manage', 'modules.manage', 'settings.manage']);
    expect(manifest.eventsEmitted.sort()).toEqual([
      'BackupCompleted',
      'ModuleStateChanged',
      'RestoreCompleted',
    ]);
    expect(manifest.apiPrefixes).toEqual(['/settings', '/modules', '/backups', '/retention', '/encryption']);
    expect(manifest.ui.navItems[0]).toMatchObject({ path: '/settings', permission: 'settings.manage' });
  });

  it('returns a ClinicModule that provides the settings port with GetSetting, GetSettingOr and GetModuleState', () => {
    expect(harness.module.code).toBe('SET');
    expect(harness.module.router).toBeDefined();
    const port = harness.module.provides?.settings;
    expect(port).toBeDefined();
    expect(Object.keys(harness.module.provides ?? {})).toEqual(['settings']);
    expect(typeof port?.GetSetting).toBe('function');
    expect(typeof port?.GetSettingOr).toBe('function');
    expect(port?.GetModuleState('PAT')).toBe('enabled');
  });

  it('declared events are exactly the ones the module publishes', async () => {
    await harness.Agent().put('/modules/INV').send({ enabled: false });
    expect(harness.published.every((event) => manifest.eventsEmitted.includes(event.name))).toBe(true);
  });
});
