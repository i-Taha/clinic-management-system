import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { AptServices } from '../service/apt-services';
import { QueueQuerySchema, WalkInBodySchema } from '../validation/appointment-schemas';
import { ToActor } from './route-helpers';

/** Walk-in registration and the daily queue board. */
export function RegisterQueueRoutes(router: Router, ctx: ModuleContext, services: AptServices): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.post('/walk-ins', Authorize('queue.manage'), Validate({ body: WalkInBodySchema }), (req, res) => {
    const { body } = GetValidated<{ patientId: string; doctorId: string; reason?: string | null }>(req);
    SendOk(res, services.queue.RegisterWalkIn(body, ToActor(req)), {}, 201);
  });

  router.get('/queue', Authorize('appointments.read'), Validate({ query: QueueQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, { date?: string; doctorId?: string }>(req);
    SendOk(res, services.queue.GetQueue(query.date ?? null, query.doctorId ?? null, ToActor(req)));
  });
}
