import express, { type Express, type RequestHandler } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { AppConfig } from '../shared/config';
import {
  AllowedOrigins,
  ApiNotFound,
  CreateAccessControl,
  CsrfProtection,
  ErrorHandler,
  GeneralRateLimiter,
  OverloadGuard,
  HostGuard,
  NoStoreForApi,
  RequestIdMiddleware,
  SecurityHeaders,
  SendOk,
  SessionAuth,
} from '../shared/http';
import { GetLogger } from '../shared/logger';
import type { ModuleLoader } from './module-loader';
import type { PortRegistry } from './port-registry';

/** Paths reachable without a session (relative to /api/v1). */
export const PUBLIC_API_PATHS = ['/auth/login'] as const;

export interface ServerDeps {
  config: AppConfig;
  loader: ModuleLoader;
  portRegistry: PortRegistry;
  /** Actual listening port (may differ from config.port when 4173 was busy). */
  GetPort: () => number;
}

const logger = GetLogger('server');

function UiFallback(uiDir: string): RequestHandler {
  const indexPath = join(uiDir, 'index.html');
  return (req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    if (!existsSync(indexPath)) {
      res
        .status(503)
        .type('text/plain')
        .send('The user interface has not been built yet. Run scripts\\setup-clinic.bat.');
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexPath);
  };
}

/**
 * Assembles the Express app (architecture 3.1): requestId -> host guard -> security headers -> body limit ->
 * static UI -> /api/health (public) -> /api/v1 [rate limit -> session -> CSRF -> modules] -> 404 -> error handler.
 */
export function CreateServer(deps: ServerDeps): Express {
  const { config, loader, portRegistry, GetPort } = deps;
  const app = express();
  app.disable('x-powered-by');

  app.use(RequestIdMiddleware());
  app.use(HostGuard(GetPort));
  app.use(SecurityHeaders());
  app.use(express.json({ limit: '1mb', strict: true }));

  app.get('/api/health', NoStoreForApi(), (req, res) => {
    const modules = Object.fromEntries(loader.GetStatuses().map((status) => [status.code, status.state]));
    const allOk = Object.values(modules).every((state) => state === 'ok' || state === 'disabled');
    res.status(200).json({
      status: allOk ? 'ok' : 'degraded',
      version: config.appVersion,
      uptimeSec: Math.round(process.uptime()),
      modules,
      requestId: req.requestId,
    });
  });

  const api = express.Router();
  api.use(NoStoreForApi());
  api.use(
    OverloadGuard({
      maxConcurrent: config.maxConcurrentRequests,
      maxEventLoopLagMs: config.maxEventLoopLagMs,
      retryAfterSeconds: config.overloadRetryAfterSeconds,
    }),
  );
  api.use(GeneralRateLimiter(config.rateLimitEnabled));
  api.use(SessionAuth(() => portRegistry.ports.session, { publicPaths: PUBLIC_API_PATHS }));
  api.use(
    CsrfProtection({
      GetAllowedOrigins: () => AllowedOrigins(GetPort()),
      tokenExemptPaths: PUBLIC_API_PATHS,
    }),
  );

  const { RequireSession } = CreateAccessControl(() => portRegistry.ports.audit);
  api.get('/system/modules', RequireSession(), (_req, res) => {
    SendOk(
      res,
      loader.GetStatuses().map(({ code, state, core }) => ({ code, state, core })),
    );
  });

  api.use(loader.CreateRouter());
  api.use(ApiNotFound());

  app.use('/api/v1', api);
  app.use('/api', ApiNotFound());

  app.use(
    express.static(config.uiDir, {
      index: 'index.html',
      etag: true,
      setHeaders: (res, filePath) => {
        // index.html must always be revalidated so upgrades are picked up; hashed assets never change.
        const isHashedAsset = /[\\/]assets[\\/]/.test(filePath);
        res.setHeader('Cache-Control', isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }),
  );
  app.use(UiFallback(config.uiDir));
  app.use(ErrorHandler());

  logger.Debug('server assembled');
  return app;
}
