import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { AppError } from './app-error';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const CSRF_HEADER = 'x-csrf-token';

export function HashCsrfToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

function ConstantTimeEquals(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, 'utf8');
  const bufferB = Buffer.from(b, 'utf8');
  return bufferA.length === bufferB.length && timingSafeEqual(bufferA, bufferB);
}

export interface CsrfOptions {
  GetAllowedOrigins: () => string[];
  /** Public state-changing paths exempt from the token (login) but still subject to the Origin check. */
  tokenExemptPaths: readonly string[];
}

/**
 * CSRF protection (security-design 6): Origin must be loopback-app origin when present, and state-changing
 * requests with a session must carry X-CSRF-Token whose SHA-256 equals the session's stored hash.
 */
export function CsrfProtection(options: CsrfOptions): RequestHandler {
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.headers.origin;
    if (origin !== undefined && !options.GetAllowedOrigins().includes(origin)) {
      return next(AppError.CsrfInvalid());
    }
    if (options.tokenExemptPaths.includes(req.path)) return next();

    const session = req.session;
    const supplied = req.headers[CSRF_HEADER];
    if (!session || typeof supplied !== 'string' || supplied === '') return next(AppError.CsrfInvalid());
    if (!ConstantTimeEquals(HashCsrfToken(supplied), session.csrfTokenHash))
      return next(AppError.CsrfInvalid());
    return next();
  };
}
