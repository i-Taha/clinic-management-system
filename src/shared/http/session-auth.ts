import type { RequestHandler } from 'express';
import type { SessionResolverPort } from '../contracts';
import { AppError } from './app-error';
import { ParseCookies, SESSION_COOKIE_NAME } from './cookies';

export interface SessionAuthOptions {
  /** Paths (relative to /api/v1) reachable without a session, e.g. ['/auth/login']. */
  publicPaths: readonly string[];
}

/**
 * Resolves the session cookie through SessionResolverPort and attaches req.session.
 * Everything except the declared public paths requires a valid session (deny by default).
 */
export function SessionAuth(
  GetResolver: () => SessionResolverPort,
  options: SessionAuthOptions,
): RequestHandler {
  return (req, _res, next) => {
    const isPublic = options.publicPaths.includes(req.path);
    const token = ParseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
    if (!token) {
      if (isPublic) return next();
      return next(AppError.Unauthenticated());
    }
    const resolution = GetResolver().ResolveSession(token, req.sourceIp);
    if (resolution.kind === 'valid') {
      req.session = resolution.session;
      return next();
    }
    if (isPublic) return next();
    return next(resolution.kind === 'expired' ? AppError.SessionExpired() : AppError.Unauthenticated());
  };
}
