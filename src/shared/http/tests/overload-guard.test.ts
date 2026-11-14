import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { OverloadGuard, RequestIdMiddleware, SendOk } from '..';

function Build(options: Parameters<typeof OverloadGuard>[0]): express.Express {
  const app = express();
  app.use(RequestIdMiddleware());
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  const api = express.Router();
  api.use(OverloadGuard(options));
  api.get('/fast', (_req, res) => SendOk(res, { ok: true }));
  api.get('/hold', () => {
    // never answers: the request stays in flight until the client goes away
  });
  app.use('/api/v1', api);
  return app;
}

describe('OverloadGuard (PERF-05)', () => {
  it('passes requests through when under the limits', async () => {
    const app = Build({ maxConcurrent: 2, maxEventLoopLagMs: 100, retryAfterSeconds: 3, GetLagMs: () => 5 });
    const response = await request(app).get('/api/v1/fast');
    expect(response.status).toBe(200);
  });

  it('answers 503 SERVER_BUSY with Retry-After and the standard envelope when the event loop is too slow', async () => {
    const app = Build({ maxConcurrent: 0, maxEventLoopLagMs: 100, retryAfterSeconds: 3, GetLagMs: () => 900 });
    const response = await request(app).get('/api/v1/fast');
    expect(response.status).toBe(503);
    expect(response.headers['retry-after']).toBe('3');
    expect(response.body).toMatchObject({ success: false, data: null, error: { code: 'SERVER_BUSY' } });
    expect(response.body.meta.requestId).toBeTruthy();
  });

  it('never refuses the health endpoint (it is mounted outside the guarded router)', async () => {
    const app = Build({ maxConcurrent: 1, maxEventLoopLagMs: 100, retryAfterSeconds: 3, GetLagMs: () => 900 });
    expect((await request(app).get('/api/health')).status).toBe(200);
  });

  it('refuses the request over the concurrency limit and accepts again once one finishes', async () => {
    const app = Build({ maxConcurrent: 1, maxEventLoopLagMs: 0, retryAfterSeconds: 2 });
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}/api/v1`;
    try {
      const held = fetch(`${base}/hold`);
      await new Promise((resolve) => setTimeout(resolve, 50));
      const refused = await fetch(`${base}/fast`);
      expect(refused.status).toBe(503);
      expect(refused.headers.get('retry-after')).toBe('2');
      expect(((await refused.json()) as { error: { code: string } }).error.code).toBe('SERVER_BUSY');
      server.closeAllConnections();
      await held.catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect((await fetch(`${base}/fast`)).status).toBe(200);
    } finally {
      server.close();
    }
  });

  it('is a no-op when both checks are off', async () => {
    const app = Build({ maxConcurrent: 0, maxEventLoopLagMs: 0, retryAfterSeconds: 2 });
    expect((await request(app).get('/api/v1/fast')).status).toBe(200);
  });
});
