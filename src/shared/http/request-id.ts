import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

/** Assigns a correlation id and records the (loopback) source address. */
export function RequestIdMiddleware(): RequestHandler {
  return (req, res, next) => {
    req.requestId = randomUUID();
    req.sourceIp = req.socket.remoteAddress ?? null;
    res.setHeader('X-Request-Id', req.requestId);
    next();
  };
}
