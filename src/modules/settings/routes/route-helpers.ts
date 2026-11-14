import type { Request } from 'express';
import { AppError } from '../../../shared/http';
import type { ActorContext } from '../types/settings-types';

/** Acting user from the resolved session (Authorize has already guaranteed one exists). */
export function ActorFrom(req: Request): ActorContext {
  const session = req.session;
  if (!session) throw AppError.Unauthenticated();
  return {
    userId: session.userId,
    username: session.username,
    roleId: session.roleId,
    sourceIp: req.sourceIp,
  };
}
