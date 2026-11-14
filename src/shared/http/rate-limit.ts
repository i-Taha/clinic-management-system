import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { BuildErrorEnvelope } from './envelope';

function Limiter(windowMs: number, limit: number, enabled: boolean, keyBy?: RequestHandler): RequestHandler {
  if (!enabled) return (_req, _res, next) => next();
  void keyBy;
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json(
        BuildErrorEnvelope(req.requestId, {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please wait and try again.',
        }),
      );
    },
  });
}

/** Login: 5 attempts per minute per client (security-design 3). */
export function LoginRateLimiter(enabled: boolean): RequestHandler {
  return Limiter(60_000, 5, enabled);
}

/** General API limit: 300 requests per minute per client (security-design 6). */
export function GeneralRateLimiter(enabled: boolean): RequestHandler {
  return Limiter(60_000, 300, enabled);
}
