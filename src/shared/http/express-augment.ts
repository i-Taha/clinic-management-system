import type { SessionContext } from '../contracts';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId: string;
      /** Set by SessionAuth when a valid session cookie is present. */
      session?: SessionContext;
      /** Source IP as seen by the server (loopback expected). */
      sourceIp: string | null;
    }
    interface Locals {
      validated?: { body?: unknown; query?: unknown; params?: unknown };
      faultModule?: string;
    }
  }
}

export {};
