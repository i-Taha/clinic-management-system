import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import {
  CreateServiceSchema,
  IdParamsSchema,
  ListServicesQuerySchema,
  UpdateServiceSchema,
  type CreateServiceInput,
  type ListServicesQuery,
  type UpdateServiceInput,
} from '../validation/billing-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

/** US-BIL-001: service and price catalogue. billing.read can look; catalogue.manage changes it. */
export function RegisterCatalogueRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get('/services', Authorize('billing.read'), Validate({ query: ListServicesQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, ListServicesQuery>(req);
    const { rows, total } = services.catalogue.List(ActorFrom(req), query);
    SendOk(res, rows, { page: query.page, pageSize: query.pageSize, total });
  });

  router.post('/services', Authorize('catalogue.manage'), Validate({ body: CreateServiceSchema }), (req, res) => {
    const { body } = GetValidated<CreateServiceInput>(req);
    SendOk(res, services.catalogue.Create(ActorFrom(req), body), {}, 201);
  });

  router.get('/services/:id', Authorize('billing.read'), Validate({ params: IdParamsSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, { id: string }>(req);
    SendOk(res, services.catalogue.Get(ActorFrom(req), params.id));
  });

  router.patch(
    '/services/:id',
    Authorize('catalogue.manage'),
    Validate({ params: IdParamsSchema, body: UpdateServiceSchema }),
    (req, res) => {
      const { params, body } = GetValidated<UpdateServiceInput, unknown, { id: string }>(req);
      SendOk(res, services.catalogue.Update(ActorFrom(req), params.id, body));
    },
  );
}
