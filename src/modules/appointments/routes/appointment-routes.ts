import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { AptServices } from '../service/apt-services';
import type { BookInput, ListInput } from '../service/appointment-service';
import {
  BookBodySchema,
  CancelBodySchema,
  EmptyBodySchema,
  IdParamSchema,
  ListQuerySchema,
  RescheduleBodySchema,
} from '../validation/appointment-schemas';
import { ToActor, type IdParams } from './route-helpers';

/** Appointment endpoints (api-specification M3). */
export function RegisterAppointmentRoutes(router: Router, ctx: ModuleContext, services: AptServices): void {
  const { Authorize, Validate, SendOk } = ctx.http;
  const { appointments, queue } = services;

  router.get('/appointments', Authorize('appointments.read'), Validate({ query: ListQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, ListInput>(req);
    const { rows, total, hasMore } = appointments.List(query, ToActor(req));
    SendOk(res, rows, { page: query.page, pageSize: query.pageSize, total, hasMore });
  });

  router.post('/appointments', Authorize('appointments.book'), Validate({ body: BookBodySchema }), (req, res) => {
    const { body } = GetValidated<BookInput>(req);
    SendOk(res, appointments.Book(body, ToActor(req)), {}, 201);
  });

  router.get('/appointments/:id', Authorize('appointments.read'), Validate({ params: IdParamSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, IdParams>(req);
    SendOk(res, appointments.Get(params.id, ToActor(req)));
  });

  router.post(
    '/appointments/:id/reschedule',
    Authorize('appointments.book'),
    Validate({ params: IdParamSchema, body: RescheduleBodySchema }),
    (req, res) => {
      const { params, body } = GetValidated<{ startAt: string; doctorId?: string }, unknown, IdParams>(req);
      SendOk(res, appointments.Reschedule(params.id, body, ToActor(req)), {}, 201);
    },
  );

  router.post(
    '/appointments/:id/cancel',
    Authorize('appointments.cancel'),
    Validate({ params: IdParamSchema, body: CancelBodySchema }),
    (req, res) => {
      const { params, body } = GetValidated<{ reason: string }, unknown, IdParams>(req);
      SendOk(res, appointments.Cancel(params.id, body.reason, ToActor(req)));
    },
  );

  router.post(
    '/appointments/:id/check-in',
    Authorize('queue.manage'),
    Validate({ params: IdParamSchema, body: EmptyBodySchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      SendOk(res, queue.CheckIn(params.id, ToActor(req)));
    },
  );

  router.post(
    '/appointments/:id/no-show',
    Authorize('queue.manage'),
    Validate({ params: IdParamSchema, body: EmptyBodySchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      SendOk(res, appointments.MarkNoShow(params.id, ToActor(req)));
    },
  );
}
