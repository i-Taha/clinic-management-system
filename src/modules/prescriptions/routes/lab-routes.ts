import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import {
  CreateLabOrderSchema,
  IdParamsSchema,
  LabResultSchema,
  ListLabOrdersQuerySchema,
  type CreateLabOrderInput,
  type LabResultInput,
  type ListLabOrdersQuery,
} from '../validation/rx-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

type IdParams = { id: string };

/** US-RX-004 / US-RX-005: lab orders and manual results. `/lab-orders/tests` precedes the `:id` routes. */
export function RegisterLabRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get('/lab-orders/tests', Authorize('lab.order'), (_req, res) => {
    SendOk(res, services.labOrders.ListTests());
  });

  router.post('/lab-orders', Authorize('lab.order'), Validate({ body: CreateLabOrderSchema }), (req, res) => {
    const { body } = GetValidated<CreateLabOrderInput>(req);
    SendOk(res, services.labOrders.Order(ActorFrom(req), body), {}, 201);
  });

  router.get('/lab-orders', Authorize('lab.read'), Validate({ query: ListLabOrdersQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, ListLabOrdersQuery>(req);
    SendOk(res, services.labOrders.List(ActorFrom(req), query));
  });

  router.put(
    '/lab-orders/:id/result',
    Authorize('lab.result'),
    Validate({ params: IdParamsSchema, body: LabResultSchema }),
    (req, res) => {
      const { params, body } = GetValidated<LabResultInput, unknown, IdParams>(req);
      SendOk(res, services.labResults.EnterResult(ActorFrom(req), params.id, body));
    },
  );

  router.post('/lab-orders/:id/cancel', Authorize('lab.order'), Validate({ params: IdParamsSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, IdParams>(req);
    SendOk(res, services.labOrders.Cancel(ActorFrom(req), params.id));
  });
}
