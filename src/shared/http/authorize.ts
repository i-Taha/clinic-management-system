import type { Request, RequestHandler } from 'express';
import type { AuditPort } from '../contracts';
import { AppError } from './app-error';

/** Marker property so the startup self-check (and tests) can verify every route declares a permission. */
export interface AuthorizeHandler extends RequestHandler {
  requiredPermission: string;
}

export const SESSION_ONLY_PERMISSION = '*session*';

function RecordDenial(audit: AuditPort, req: Request, permission: string): void {
  try {
    audit.Record({
      action: 'rbac.denied',
      outcome: 'denied',
      entityType: 'route',
      entityId: `${req.method} ${req.baseUrl}${req.path}`.slice(0, 200),
      summary: `missing permission ${permission}`,
      userId: req.session?.userId ?? null,
      username: req.session?.username ?? null,
      roleId: req.session?.roleId ?? null,
      sourceIp: req.sourceIp,
    });
  } catch {
    // auditing a denial must never turn a 403 into a 500
  }
}

/**
 * Factory for the deny-by-default authorization middleware (G-13). Denied attempts are audited.
 * Use `Authorize('patients.read')` on every route; `RequireSession()` for routes any signed-in user may call.
 */
export function CreateAccessControl(GetAudit: () => AuditPort): {
  Authorize: (permission: string) => AuthorizeHandler;
  RequireSession: () => AuthorizeHandler;
} {
  const Authorize = (permission: string): AuthorizeHandler => {
    const handler: RequestHandler = (req, _res, next) => {
      if (!req.session) return next(AppError.Unauthenticated());
      if (req.session.mustChangePassword && !req.path.startsWith('/auth/')) {
        return next(new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'You must change your password first'));
      }
      if (!req.session.permissions.includes(permission)) {
        RecordDenial(GetAudit(), req, permission);
        return next(AppError.Forbidden());
      }
      return next();
    };
    return Object.assign(handler, { requiredPermission: permission });
  };

  const RequireSession = (): AuthorizeHandler => {
    const handler: RequestHandler = (req, _res, next) =>
      req.session ? next() : next(AppError.Unauthenticated());
    return Object.assign(handler, { requiredPermission: SESSION_ONLY_PERMISSION });
  };

  return { Authorize, RequireSession };
}

interface RouterLayerLike {
  route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: unknown }> };
  handle?: { stack?: RouterLayerLike[] };
}

/**
 * Walks an Express router and lists routes that lack an Authorize/RequireSession handler (startup self-check,
 * TC-SEC-RBAC-COVERAGE). `publicRoutes` entries look like 'POST /auth/login'.
 */
export function FindUnauthorizedRoutes(router: unknown, publicRoutes: readonly string[] = []): string[] {
  const missing: string[] = [];
  const stack = ((router as { stack?: RouterLayerLike[] }).stack ?? []) as RouterLayerLike[];
  for (const layer of stack) {
    if (layer.route) {
      const handlers = layer.route.stack.map((entry) => entry.handle as Partial<AuthorizeHandler>);
      const hasAuthorize = handlers.some((handle) => typeof handle.requiredPermission === 'string');
      for (const method of Object.keys(layer.route.methods)) {
        const label = `${method.toUpperCase()} ${layer.route.path}`;
        if (!hasAuthorize && !publicRoutes.includes(label)) missing.push(label);
      }
    } else if (layer.handle?.stack) {
      missing.push(...FindUnauthorizedRoutes(layer.handle, publicRoutes));
    }
  }
  return missing;
}
