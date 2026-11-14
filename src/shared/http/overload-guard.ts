import type { RequestHandler } from 'express';
import { BuildErrorEnvelope } from './envelope';
import { ErrorCode } from './app-error';

export interface OverloadGuardOptions {
  /** Requests being handled at the same time before new ones are refused. 0 disables the limit. */
  maxConcurrent: number;
  /** Event-loop delay in milliseconds above which new requests are refused. 0 disables the check. */
  maxEventLoopLagMs: number;
  /** Value of the `Retry-After` header (seconds). */
  retryAfterSeconds: number;
  /** Current event-loop delay in milliseconds (injectable for tests). */
  GetLagMs?: () => number;
}

const SAMPLE_MS = 100;
let lagMs = 0;
let sampler: NodeJS.Timeout | null = null;

/** Starts (once per process) a timer whose drift measures how long the single Node thread is blocked. */
function StartLagSampler(): void {
  if (sampler) return;
  let expected = Date.now() + SAMPLE_MS;
  sampler = setInterval(() => {
    const now = Date.now();
    lagMs = Math.max(0, now - expected);
    expected = now + SAMPLE_MS;
  }, SAMPLE_MS);
  sampler.unref();
}

/**
 * Overload protection: when the app is already handling too many requests, or the event loop is too far behind,
 * a new request is answered at once with 503 SERVER_BUSY + `Retry-After` (standard envelope) instead of waiting
 * until the client's connection resets or times out. Mount it ONLY on the API router so `/api/health` stays reachable.
 */
export function OverloadGuard(options: OverloadGuardOptions): RequestHandler {
  const { maxConcurrent, maxEventLoopLagMs, retryAfterSeconds } = options;
  if (maxConcurrent <= 0 && maxEventLoopLagMs <= 0) return (_req, _res, next) => next();
  const GetLag = options.GetLagMs ?? ((): number => lagMs);
  if (!options.GetLagMs && maxEventLoopLagMs > 0) StartLagSampler();
  let inFlight = 0;

  return (req, res, next) => {
    const tooMany = maxConcurrent > 0 && inFlight >= maxConcurrent;
    const tooSlow = maxEventLoopLagMs > 0 && GetLag() > maxEventLoopLagMs;
    if (tooMany || tooSlow) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(503).json(
        BuildErrorEnvelope(req.requestId, {
          code: ErrorCode.SERVER_BUSY,
          message: 'The clinic application is busy. Please try again in a moment.',
        }),
      );
      return;
    }
    inFlight += 1;
    let released = false;
    const Release = (): void => {
      if (released) return;
      released = true;
      inFlight -= 1;
    };
    res.once('finish', Release);
    res.once('close', Release);
    next();
  };
}
