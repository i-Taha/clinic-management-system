import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import {
  CreateItemSchema,
  IdParamsSchema,
  ListItemsQuerySchema,
  UpdateItemSchema,
  type CreateItemInput,
  type ListItemsQuery,
  type UpdateItemInput,
} from '../validation/item-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

/** US-INV-001: items catalogue. Read for catalogue lookup, manage for changes. */
export function RegisterItemRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get(
    '/inventory/items',
    Authorize('inventory.read'),
    Validate({ query: ListItemsQuerySchema }),
    (req, res) => {
      const { query } = GetValidated<unknown, ListItemsQuery>(req);
      const { items, total } = services.items.List(query);
      SendOk(res, items, { page: query.page, pageSize: query.pageSize, total });
    },
  );

  router.post(
    '/inventory/items',
    Authorize('inventory.manage'),
    Validate({ body: CreateItemSchema }),
    (req, res) => {
      const { body } = GetValidated<CreateItemInput>(req);
      SendOk(res, services.items.Create(ActorFrom(req), body), {}, 201);
    },
  );

  router.get(
    '/inventory/items/:id',
    Authorize('inventory.read'),
    Validate({ params: IdParamsSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, { id: string }>(req);
      SendOk(res, services.items.Get(params.id));
    },
  );

  router.patch(
    '/inventory/items/:id',
    Authorize('inventory.manage'),
    Validate({ params: IdParamsSchema, body: UpdateItemSchema }),
    (req, res) => {
      const { params, body } = GetValidated<UpdateItemInput, unknown, { id: string }>(req);
      SendOk(res, services.items.Update(ActorFrom(req), params.id, body));
    },
  );
}
