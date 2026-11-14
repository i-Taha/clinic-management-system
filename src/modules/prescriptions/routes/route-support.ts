import type { Request } from 'express';
import { AppError } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { RxServices } from '../service/build-services';
import type { Actor } from '../types/rx-types';

export interface RouteDeps {
  ctx: ModuleContext;
  services: RxServices;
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
    breakGlassId: session.breakGlass?.breakGlassId ?? null,
  };
}
