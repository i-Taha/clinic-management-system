import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { AptServices } from '../service/apt-services';
import { DoctorParamSchema } from '../validation/appointment-schemas';
import {
  AddTimeOffBodySchema,
  SetScheduleBodySchema,
  SlotsQuerySchema,
  TimeOffParamsSchema,
  TimeOffQuerySchema,
  type ScheduleRuleInput,
} from '../validation/schedule-schemas';
import { ToActor, type IdParams } from './route-helpers';

interface TimeOffBody {
  startsAt: string;
  endsAt: string;
  reason?: string | null;
}

/** Doctor schedule, time-off and slot endpoints (api-specification M3). */
export function RegisterScheduleRoutes(router: Router, ctx: ModuleContext, services: AptServices): void {
  const { Authorize, Validate, SendOk } = ctx.http;
  const { schedules } = services;

  router.get(
    '/doctors/:id/schedule',
    Authorize('appointments.read'),
    Validate({ params: DoctorParamSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      SendOk(res, schedules.GetSchedule(params.id));
    },
  );

  router.put(
    '/doctors/:id/schedule',
    Authorize('schedules.manage'),
    Validate({ params: DoctorParamSchema, body: SetScheduleBodySchema }),
    (req, res) => {
      const { params, body } = GetValidated<ScheduleRuleInput[], unknown, IdParams>(req);
      SendOk(res, schedules.SetSchedule(params.id, body, ToActor(req)));
    },
  );

  router.get(
    '/doctors/:id/time-off',
    Authorize('schedules.manage'),
    Validate({ params: DoctorParamSchema, query: TimeOffQuerySchema }),
    (req, res) => {
      const { params, query } = GetValidated<unknown, { from?: string }, IdParams>(req);
      SendOk(res, schedules.ListTimeOff(params.id, query.from ?? null));
    },
  );

  router.post(
    '/doctors/:id/time-off',
    Authorize('schedules.manage'),
    Validate({ params: DoctorParamSchema, body: AddTimeOffBodySchema }),
    (req, res) => {
      const { params, body } = GetValidated<TimeOffBody, unknown, IdParams>(req);
      SendOk(res, schedules.AddTimeOff(params.id, body, ToActor(req)), {}, 201);
    },
  );

  router.delete(
    '/doctors/:id/time-off/:toid',
    Authorize('schedules.manage'),
    Validate({ params: TimeOffParamsSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, IdParams & { toid: string }>(req);
      schedules.RemoveTimeOff(params.id, params.toid, ToActor(req));
      SendOk(res, { removed: true });
    },
  );

  router.get(
    '/doctors/:id/slots',
    Authorize('appointments.read'),
    Validate({ params: DoctorParamSchema, query: SlotsQuerySchema }),
    (req, res) => {
      const { params, query } = GetValidated<unknown, { date: string }, IdParams>(req);
      SendOk(res, schedules.GetSlots(params.id, query.date));
    },
  );
}
