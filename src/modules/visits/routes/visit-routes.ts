import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import {
  IdParamsSchema,
  StartVisitSchema,
  UpdateVisitSchema,
  VisitListQuerySchema,
  type StartVisitInput,
  type UpdateVisitInput,
  type VisitListQuery,
} from '../validation/visit-schemas';
import { ActorFrom, ParamOf, type RouteDeps } from './route-support';

/** Visit lifecycle, detail and history routes (US-VIS-001, US-VIS-003 content, US-VIS-006). */
export function RegisterVisitRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;
  const params = Validate({ params: IdParamsSchema });

  router.post('/visits', Authorize('visits.start'), Validate({ body: StartVisitSchema }), (req, res) => {
    const { body } = GetValidated<StartVisitInput>(req);
    SendOk(res, services.visits.StartVisit(ActorFrom(req), body), {}, 201);
  });

  router.get('/visits', Authorize('visits.read'), Validate({ query: VisitListQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, VisitListQuery>(req);
    const { items, total } = services.visits.List(ActorFrom(req), query);
    SendOk(res, items, { page: query.page, pageSize: query.pageSize, total });
  });

  router.get('/visits/:id', Authorize('visits.read'), params, (req, res) => {
    SendOk(res, services.visits.GetDetail(ActorFrom(req), ParamOf(req, 'id')));
  });

  router.patch('/visits/:id', Authorize('visits.write'), Validate({ params: IdParamsSchema, body: UpdateVisitSchema }), (req, res) => {
    const { body } = GetValidated<UpdateVisitInput>(req);
    SendOk(res, services.visits.UpdateVisit(ActorFrom(req), ParamOf(req, 'id'), body));
  });

  router.post('/visits/:id/complete', Authorize('visits.write'), params, (req, res) => {
    SendOk(res, services.visits.CompleteVisit(ActorFrom(req), ParamOf(req, 'id')));
  });

  router.get('/patients/:id/visits', Authorize('visits.read'), params, (req, res) => {
    SendOk(res, services.visits.ListPatientVisits(ActorFrom(req), ParamOf(req, 'id')));
  });
}
