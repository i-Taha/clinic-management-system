import type { Request } from 'express';
import { ActorFromSession, SYSTEM_ACTOR, type Actor } from '../types/appointment-types';

/** Builds the acting user from the authenticated session (routes only run after Authorize). */
export function ToActor(req: Request): Actor {
  return req.session ? ActorFromSession(req.session, req.sourceIp ?? null) : SYSTEM_ACTOR;
}

export interface IdParams {
  id: string;
}
