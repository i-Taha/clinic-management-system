import type { RequestHandler } from 'express';
import { AppError } from './app-error';

/**
 * Rejects requests whose Host header is not loopback:<port> (DNS-rebinding defense, security-design 6).
 * `GetPort` is evaluated per request because the port may be chosen at startup.
 */
export function HostGuard(GetPort: () => number): RequestHandler {
  return (req, _res, next) => {
    const port = GetPort();
    const allowed = [`127.0.0.1:${port}`, `localhost:${port}`];
    const host = (req.headers.host ?? '').toLowerCase();
    if (!allowed.includes(host)) {
      next(new AppError(400, 'INVALID_HOST', 'Invalid Host header'));
      return;
    }
    next();
  };
}

export function AllowedOrigins(port: number): string[] {
  return [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
}
