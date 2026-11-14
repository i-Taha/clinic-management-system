import type { Request } from 'express';
import type { ViewerContext } from '../types/patient-types';

/** Builds the caller context from the (already authenticated) session. Routes only run after Authorize. */
export function ToViewer(req: Request): ViewerContext {
  const session = req.session;
  return {
    userId: session?.userId ?? null,
    username: session?.username ?? null,
    roleId: session?.roleId ?? null,
    sourceIp: req.sourceIp ?? null,
    permissions: session?.permissions ?? [],
  };
}
