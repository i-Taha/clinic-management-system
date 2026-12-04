import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { AuditEventInput, SessionContext } from '../../shared/contracts';
import {
  AppError,
  CreateAccessControl,
  CsrfProtection,
  ErrorHandler,
  FindUnauthorizedRoutes,
  RequestIdMiddleware,
  SendOk,
  SessionAuth,
  Validate,
  GetValidated,
} from '../../shared/http';
import { authCookie, CreateFakeResolver, CreateSession, TEST_CSRF, TEST_TOKEN } from './helpers/test-helpers';

function BuildApp(session: SessionContext, audit: AuditEventInput[] = []): express.Express {
  const app = express();
  app.use(RequestIdMiddleware());
  app.use(express.json({ limit: '1kb' }));
  app.use(SessionAuth(() => CreateFakeResolver(session), { publicPaths: ['/public'] }));
  app.use(
    CsrfProtection({ GetAllowedOrigins: () => ['http://127.0.0.1:4173'], tokenExemptPaths: ['/public'] }),
  );
  const { Authorize, RequireSession } = CreateAccessControl(() => ({
    Record: (event) => void audit.push(event),
  }));

  app.get('/public', (_req, res) => SendOk(res, { open: true }));
  app.get('/secret', Authorize('patients.read'), (_req, res) => SendOk(res, { secret: true }));
  app.get('/me', RequireSession(), (req, res) => SendOk(res, { user: req.session?.username }));
  app.post('/change', Authorize('patients.update'), (_req, res) => SendOk(res, { changed: true }, {}, 201));
  app.post(
    '/validated',
    Authorize('patients.create'),
    Validate({ body: z.object({ name: z.string().min(2) }).strict() }),
    (req, res) => SendOk(res, GetValidated<{ name: string }>(req).body),
  );
  app.get('/boom', Authorize('patients.read'), () => {
    throw new Error('SECRET-INTERNAL-DETAIL at C:\\src\\file.ts:12');
  });
  app.get('/typed', Authorize('patients.read'), () => {
    throw AppError.Conflict('SLOT_CONFLICT', 'Slot taken', { rule: 'BR-APT-01' });
  });
  app.use(ErrorHandler());
  return app;
}

const cookie = authCookie;

describe('Authorize: deny by default (G-13)', () => {
  it('401 without a session, envelope shape is stable', async () => {
    const res = await request(BuildApp(CreateSession(['patients.read']))).get('/secret');
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, data: null, error: { code: 'UNAUTHENTICATED' } });
    expect(res.body.meta.requestId).toBeTruthy();
  });

  it('403 when the permission is missing and the denial is audited', async () => {
    const audit: AuditEventInput[] = [];
    const res = await request(BuildApp(CreateSession(['other.permission']), audit))
      .get('/secret')
      .set('Cookie', cookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'rbac.denied', outcome: 'denied', userId: 'u1' });
  });

  it('200 with the permission; RequireSession works for any signed-in user', async () => {
    const app = BuildApp(CreateSession(['patients.read']));
    expect((await request(app).get('/secret').set('Cookie', cookie)).status).toBe(200);
    expect((await request(app).get('/me').set('Cookie', cookie)).body.data.user).toBe('tester');
  });

  it('forces a password change before other routes when required', async () => {
    const app = BuildApp(CreateSession(['patients.read'], { mustChangePassword: true }));
    const res = await request(app).get('/secret').set('Cookie', cookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');
  });

  it('public paths work without a session', async () => {
    expect((await request(BuildApp(CreateSession([]))).get('/public')).status).toBe(200);
  });

  it('expired cookie token yields 401', async () => {
    const res = await request(BuildApp(CreateSession(['patients.read'])))
      .get('/secret')
      .set('Cookie', 'cms_session=garbage');
    expect(res.status).toBe(401);
  });
});

describe('CSRF protection', () => {
  const app = BuildApp(CreateSession(['patients.update', 'patients.create']));

  it('rejects state-changing requests without the token (TC-SEC-003)', async () => {
    const res = await request(app).post('/change').set('Cookie', cookie).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('rejects a wrong token and a foreign Origin (TC-SEC-003)', async () => {
    expect(
      (await request(app).post('/change').set('Cookie', cookie).set('X-CSRF-Token', 'wrong').send({})).status,
    ).toBe(403);
    const origin = await request(app)
      .post('/change')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', TEST_CSRF)
      .set('Origin', 'http://evil.example')
      .send({});
    expect(origin.status).toBe(403);
  });

  it('accepts the correct token with the app origin; GET needs no token', async () => {
    const ok = await request(app)
      .post('/change')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', TEST_CSRF)
      .set('Origin', 'http://127.0.0.1:4173')
      .send({});
    expect(ok.status).toBe(201);
    expect((await request(app).get('/me').set('Cookie', cookie)).status).toBe(200);
    expect(TEST_TOKEN).toBeTruthy();
  });
});

describe('Validate + error handler', () => {
  const app = BuildApp(CreateSession(['patients.create', 'patients.read']));
  const post = (path: string) => request(app).post(path).set('Cookie', cookie).set('X-CSRF-Token', TEST_CSRF);

  it('returns 400 VALIDATION_FAILED with field errors; rejects unknown keys', async () => {
    const res = await post('/validated').send({ name: 'x', extra: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.fieldErrors).toBeTruthy();
  });

  it('passes parsed data to the handler on success', async () => {
    const res = await post('/validated').send({ name: 'Ann' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ name: 'Ann' });
  });

  it('hides stack traces and internals for unexpected errors (G-06) (TC-SEC-010)', async () => {
    const res = await request(app).get('/boom').set('Cookie', cookie);
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    const text = JSON.stringify(res.body);
    expect(text).not.toContain('SECRET-INTERNAL-DETAIL');
    expect(text).not.toContain('file.ts');
    expect(text).not.toContain('stack');
  });

  it('maps typed AppErrors to status, code and extra fields', async () => {
    const res = await request(app).get('/typed').set('Cookie', cookie);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'SLOT_CONFLICT', message: 'Slot taken', rule: 'BR-APT-01' });
  });

  it('rejects oversized and malformed bodies with 4xx envelopes', async () => {
    const big = await post('/validated').send({ name: 'a'.repeat(5000) });
    expect(big.status).toBe(413);
    const malformed = await post('/validated').set('Content-Type', 'application/json').send('{bad json');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('FindUnauthorizedRoutes (TC-SEC-RBAC-COVERAGE)', () => {
  it('lists routes without Authorize/RequireSession except declared public ones (TC-AUT-032)', () => {
    const { Authorize } = CreateAccessControl(() => ({ Record: () => undefined }));
    const router = express.Router();
    router.get('/ok', Authorize('a.b'), (_req, res) => res.end());
    router.get('/forgot', (_req, res) => res.end());
    router.post('/auth/login', (_req, res) => res.end());
    expect(FindUnauthorizedRoutes(router, ['POST /auth/login'])).toEqual(['GET /forgot']);
  });
});
