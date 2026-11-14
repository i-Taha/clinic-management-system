import type { Request } from 'express';
import { AppError } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { VisServices } from '../service/build-services';
import type { Actor } from '../types/visit-types';

export interface RouteDeps {
  ctx: ModuleContext;
  services: VisServices;
}

/** The caller from the session; routes run after Authorize so a session always exists. */
export function ActorFrom(req: Request): Actor {
  const session = req.session;
  if (!session) throw AppError.Unauthenticated();
  return {
    userId: session.userId,
    username: session.username,
    roleId: session.roleId,
    sourceIp: req.sourceIp,
    permissions: session.permissions,
  };
}

/** Typed access to Express 5 path params (validated by `IdParamsSchema`). */
export function ParamOf(req: Request, name: string): string {
  return String(req.params[name]);
}
