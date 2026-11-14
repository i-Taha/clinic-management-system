import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../shared/http';
import { IsPortFree, PickPort } from '../port-picker';
import {
  Agent,
  authCookie,
  BuildTestApplication,
  CreateFakeResolver,
  CreateSession,
  CreateTestConfig,
  TEST_PORT,
} from './helpers/test-helpers';

const ALL_PERMISSIONS = ['patients.read', 'users.read', 'audit.read', 'settings.manage'];

describe('full application (all 10 module skeletons, real migrations)', () => {
  const application = BuildTestApplication();
  application.portRegistry.Provide({ session: CreateFakeResolver(CreateSession(ALL_PERMISSIONS)) });
  const agent = Agent(application.app);

  it('migrates the real schema and loads every module as ok', () => {
    expect(application.migrationReport?.coreOk).toBe(true);
    const states = application.loader.GetStatuses();
    expect(states).toHaveLength(10);
    expect(states.every((status) => status.state === 'ok')).toBe(true);
    expect(states.map((s) => s.code)).toEqual([
      'AUD',
      'AUT',
      'SET',
      'PAT',
      'APT',
      'VIS',
      'INV',
      'RX',
      'BIL',
      'RPT',
    ]);
  });

  it('GET /api/health is public and reports module states without PHI', async () => {
    const res = await agent.get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(Object.keys(res.body.modules)).toHaveLength(10);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('sets security headers (CSP, nosniff, no-referrer) and hides x-powered-by', async () => {
    const res = await agent.get('/api/health');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('rejects a foreign Host header (DNS rebinding defense)', async () => {
    const res = await Agent(application.app).get('/api/health').set('Host', 'evil.example.com');
    expect(res.status).toBe(400);
  });

  it('API requires a session: /system/modules is 401 anonymously and 200 with a session', async () => {
    expect((await agent.get('/api/v1/system/modules')).status).toBe(401);
    const res = await agent.get('/api/v1/system/modules').set('Cookie', authCookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(10);
  });

  it('unknown API routes return a 404 envelope; module placeholder routes work', async () => {
    const missing = await agent.get('/api/v1/nope').set('Cookie', authCookie);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
    const status = await agent
      .get('/patients/_status'.replace('/patients', '/api/v1/patients'))
      .set('Cookie', authCookie);
    expect(status.status).toBe(200);
    expect(status.body.data).toMatchObject({ module: 'PAT', status: 'ok', implemented: false });
  });

  it('placeholder login is public but reports NOT_IMPLEMENTED until US-AUT-001 exists', async () => {
    const res = await agent.post('/api/v1/auth/login').send({ username: 'a', password: 'b' });
    expect(res.status).toBe(501);
    expect(res.body.error.code).toBe('NOT_IMPLEMENTED');
  });

  it('every module route declares Authorize/RequireSession (only POST /auth/login is public)', () => {
    const router = application.loader.CreateRouter();
    expect(FindUnauthorizedRoutes(router, ['POST /auth/login'])).toEqual([]);
  });

  it('wrong-method/forged requests without CSRF token are refused for state changes', async () => {
    const res = await agent.post('/api/v1/system/modules').set('Cookie', authCookie).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });
});

describe('launcher helpers', () => {
  it('PickPort returns the first free port from an injected checker', async () => {
    const taken = new Set([4173, 4174]);
    expect(await PickPort(4173, 10, async (port) => !taken.has(port))).toBe(4175);
  });

  it('PickPort throws when nothing is free', async () => {
    await expect(PickPort(4173, 3, async () => false)).rejects.toThrow(/No free port/);
  });

  it('IsPortFree detects a really occupied loopback port', async () => {
    const blocker = createServer();
    await new Promise<void>((resolvePromise) => blocker.listen(0, '127.0.0.1', resolvePromise));
    const port = (blocker.address() as { port: number }).port;
    expect(await IsPortFree(port)).toBe(false);
    await new Promise<void>((resolvePromise) => blocker.close(() => resolvePromise()));
    expect(await IsPortFree(port)).toBe(true);
    expect(TEST_PORT).toBe(4173);
  });
});

describe('static UI serving (regression BUG-002)', () => {
  it('revalidates index.html (no-cache) and caches hashed assets immutably; SPA fallback serves index', async () => {
    const uiDir = mkdtempSync(join(tmpdir(), 'cms-ui-'));
    try {
      mkdirSync(join(uiDir, 'assets'));
      writeFileSync(join(uiDir, 'index.html'), '<!doctype html><title>CMS</title>');
      writeFileSync(join(uiDir, 'assets', 'index-abc123.js'), 'console.log(1)');
      const application = BuildTestApplication({
        config: CreateTestConfig({ uiDir }),
        skipMigrations: true,
        registrations: [],
      });
      const agent = Agent(application.app);

      const index = await agent.get('/');
      expect(index.status).toBe(200);
      expect(index.headers['cache-control']).toBe('no-cache');

      const asset = await agent.get('/assets/index-abc123.js');
      expect(asset.headers['cache-control']).toBe('public, max-age=31536000, immutable');

      const deepLink = await agent.get('/patients/123');
      expect(deepLink.status).toBe(200);
      expect(deepLink.headers['cache-control']).toBe('no-cache');
      expect(deepLink.text).toContain('<title>CMS</title>');
    } finally {
      rmSync(uiDir, { recursive: true, force: true });
    }
  });
});
