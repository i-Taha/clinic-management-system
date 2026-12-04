import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { AppError, CreateAccessControl, ErrorHandler, RequestIdMiddleware } from '../../shared/http';
import type { ModuleManifest } from '../../shared/module-api';
import { CircuitBreaker } from '../circuit-breaker';
import type { ModuleRegistration } from '../module-loader';
import {
  BuildTestApplication,
  CreateFakeResolver,
  CreateSession,
  Agent,
  authCookie,
} from './helpers/test-helpers';

function Manifest(code: ModuleManifest['code'], prefix: string, core = false): ModuleManifest {
  return {
    code,
    name: code,
    version: '0.0.1',
    layer: 1,
    core,
    dependencies: [],
    apiPrefixes: [prefix],
    permissions: [],
    eventsEmitted: [],
    eventsConsumed: [],
    ui: { basePath: prefix, navItems: [] },
  };
}

function Registration(
  code: ModuleManifest['code'],
  prefix: string,
  setup: (router: express.Router, Authorize: ReturnType<typeof CreateAccessControl>['Authorize']) => void,
  core = false,
): ModuleRegistration {
  return {
    code,
    manifest: Manifest(code, prefix, core),
    factory: (ctx) => {
      const router = ctx.http.CreateRouter();
      setup(router, ctx.http.Authorize);
      return { code, manifest: Manifest(code, prefix, core), router };
    },
  };
}

describe('module fault isolation (G-26, ADR-004)', () => {
  it('a module that throws while loading is degraded alone; others keep serving (TC-TS-021)', async () => {
    const application = BuildTestApplication({
      skipMigrations: true,
      registrations: [
        Registration('PAT', '/patients', (router, Authorize) =>
          router.get('/patients/ping', Authorize('p.read'), (_req, res) => res.json({ ok: true })),
        ),
        {
          code: 'BIL',
          manifest: Manifest('BIL', '/invoices'),
          factory: () => {
            throw new Error('BIL exploded on load');
          },
        },
      ],
    });
    application.portRegistry.Provide({ session: CreateFakeResolver(CreateSession(['p.read'])) });
    const agent = Agent(application.app);

    const states = Object.fromEntries(application.loader.GetStatuses().map((s) => [s.code, s.state]));
    expect(states).toEqual({ PAT: 'ok', BIL: 'degraded' });

    expect((await agent.get('/api/v1/patients/ping').set('Cookie', authCookie)).status).toBe(200);
    const broken = await agent.get('/api/v1/invoices/anything').set('Cookie', authCookie);
    expect(broken.status).toBe(503);
    expect(broken.body.error.code).toBe('MODULE_DEGRADED');
    const health = await agent.get('/api/health');
    expect(health.body.status).toBe('degraded');
    expect(health.body.modules).toEqual({ PAT: 'ok', BIL: 'degraded' });
  });

  it('runtime errors trip the circuit breaker for that module only, then recover after cooldown (TC-ISO-002)', async () => {
    let now = 1_000_000;
    const application = BuildTestApplication({
      skipMigrations: true,
      registrations: [
        Registration('PAT', '/patients', (router, Authorize) => {
          router.get('/patients/bad', Authorize('p.read'), () => {
            throw new Error('handler bug');
          });
        }),
        Registration('APT', '/appointments', (router, Authorize) =>
          router.get('/appointments/ok', Authorize('p.read'), (_req, res) => res.json({ ok: 1 })),
        ),
      ],
    });
    application.portRegistry.Provide({ session: CreateFakeResolver(CreateSession(['p.read'])) });
    // Re-create a loader with an injectable clock to test cooldown deterministically.
    const breaker = new CircuitBreaker({ threshold: 3, windowMs: 10_000, cooldownMs: 5_000 });
    expect(breaker.RecordError(now)).toBe(false);
    expect(breaker.RecordError(now)).toBe(false);
    expect(breaker.RecordError(now)).toBe(true);
    expect(breaker.IsOpen(now + 1000)).toBe(true);
    now += 6000;
    expect(breaker.IsOpen(now)).toBe(false);

    const agent = Agent(application.app);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await agent.get('/api/v1/patients/bad').set('Cookie', authCookie)).status).toBe(500);
    }
    const afterTrip = await agent.get('/api/v1/patients/bad').set('Cookie', authCookie);
    expect(afterTrip.status).toBe(503);
    expect(afterTrip.body.error.code).toBe('MODULE_DEGRADED');
    // other module unaffected
    expect((await agent.get('/api/v1/appointments/ok').set('Cookie', authCookie)).status).toBe(200);
  });

  it('client errors (4xx) do not count as module faults', async () => {
    const application = BuildTestApplication({
      skipMigrations: true,
      registrations: [
        Registration('PAT', '/patients', (router, Authorize) =>
          router.get('/patients/missing', Authorize('p.read'), () => {
            throw AppError.NotFound('nope');
          }),
        ),
      ],
    });
    application.portRegistry.Provide({ session: CreateFakeResolver(CreateSession(['p.read'])) });
    const agent = Agent(application.app);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await agent.get('/api/v1/patients/missing').set('Cookie', authCookie)).status).toBe(404);
    }
    expect(application.loader.GetState('PAT')).toBe('ok');
  });

  it('malformed percent-encoded path returns 400 VALIDATION_FAILED and never trips the breaker (F-01)', async () => {
    const application = BuildTestApplication({
      skipMigrations: true,
      registrations: [
        Registration('PAT', '/patients', (router, Authorize) =>
          router.get('/patients/:id', Authorize('p.read'), (_req, res) => res.json({ ok: true })),
        ),
      ],
    });
    application.portRegistry.Provide({ session: CreateFakeResolver(CreateSession(['p.read'])) });
    const agent = Agent(application.app);
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const res = await agent.get('/api/v1/patients/%E0%A4%A').set('Cookie', authCookie);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
    expect(application.loader.GetState('PAT')).toBe('ok');
    expect(application.loader.GetStatuses()[0]?.errorCount).toBe(0);
    expect((await agent.get('/api/v1/patients/abc').set('Cookie', authCookie)).status).toBe(200);
  });

  it('an Admin-disabled optional module answers 503 MODULE_DISABLED; core modules cannot be disabled', async () => {
    const application = BuildTestApplication({
      skipMigrations: true,
      registrations: [
        Registration('PAT', '/patients', (router, Authorize) =>
          router.get('/patients/x', Authorize('p.read'), (_req, res) => res.json({ ok: true })),
        ),
        Registration(
          'AUT',
          '/auth',
          (router, Authorize) =>
            router.get('/auth/x', Authorize('p.read'), (_req, res) => res.json({ ok: true })),
          true,
        ),
      ],
    });
    application.portRegistry.Provide({ session: CreateFakeResolver(CreateSession(['p.read'])) });
    application.loader.SetAdminDisabled('PAT', true);
    application.loader.SetAdminDisabled('AUT', true);
    const agent = Agent(application.app);
    const disabled = await agent.get('/api/v1/patients/x').set('Cookie', authCookie);
    expect(disabled.status).toBe(503);
    expect(disabled.body.error.code).toBe('MODULE_DISABLED');
    expect((await agent.get('/api/v1/auth/x').set('Cookie', authCookie)).status).toBe(200);
  });

  it('module prefix patterns: exact ($) and single-segment wildcard', async () => {
    const application = BuildTestApplication({
      skipMigrations: true,
      registrations: [
        {
          code: 'AUT',
          manifest: { ...Manifest('AUT', '/doctors$'), apiPrefixes: ['/doctors$'], core: true },
          factory: (ctx) => {
            const router = ctx.http.CreateRouter();
            router.get('/doctors', ctx.http.Authorize('p.read'), (_req, res) => res.json({ list: true }));
            return { code: 'AUT', manifest: Manifest('AUT', '/doctors$', true), router };
          },
        },
        {
          code: 'APT',
          manifest: { ...Manifest('APT', '/doctors/*/schedule'), apiPrefixes: ['/doctors/*/schedule'] },
          factory: () => {
            throw new Error('APT down');
          },
        },
      ],
    });
    application.portRegistry.Provide({ session: CreateFakeResolver(CreateSession(['p.read'])) });
    const agent = Agent(application.app);
    expect((await agent.get('/api/v1/doctors').set('Cookie', authCookie)).status).toBe(200);
    const schedule = await agent.get('/api/v1/doctors/123/schedule').set('Cookie', authCookie);
    expect(schedule.status).toBe(503);
    expect(schedule.body.error.module).toBe('APT');
  });
});

describe('startup route authorization self-check (F-05)', () => {
  it('degrades an optional module whose route declares no permission; other routes keep serving', async () => {
    const application = BuildTestApplication({
      skipMigrations: true,
      registrations: [
        Registration('PAT', '/patients', (router) =>
          router.get('/patients/open', (_req, res) => res.json({ leaked: true })),
        ),
        Registration('APT', '/appointments', (router, Authorize) =>
          router.get('/appointments/ok', Authorize('p.read'), (_req, res) => res.json({ ok: 1 })),
        ),
      ],
    });
    application.portRegistry.Provide({ session: CreateFakeResolver(CreateSession(['p.read'])) });
    const agent = Agent(application.app);
    const blocked = await agent.get('/api/v1/patients/open').set('Cookie', authCookie);
    expect(blocked.status).toBe(503);
    expect(blocked.body.error.code).toBe('MODULE_DEGRADED');
    expect((await agent.get('/api/v1/appointments/ok').set('Cookie', authCookie)).status).toBe(200);
  });

  it('refuses to start when a CORE module has an undeclared route', () => {
    expect(() =>
      BuildTestApplication({
        skipMigrations: true,
        registrations: [
          Registration('AUT', '/auth', (router) => router.get('/auth/open', (_req, res) => res.json({})), true),
        ],
      }),
    ).toThrow(/without a declared permission/);
  });
});

describe('ErrorHandler wiring sanity', () => {
  it('request ids are unique per request', async () => {
    const app = express();
    app.use(RequestIdMiddleware());
    app.get('/x', (_req, res) => res.json({}));
    app.use(ErrorHandler());
    const a = await request(app).get('/x');
    const b = await request(app).get('/x');
    expect(a.headers['x-request-id']).not.toBe(b.headers['x-request-id']);
  });
});
