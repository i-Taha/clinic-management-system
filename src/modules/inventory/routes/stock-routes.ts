import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import { IdParamsSchema } from '../validation/item-schemas';
import {
  AdjustStockSchema,
  MovementsQuerySchema,
  ReceiveBatchSchema,
  type AdjustStockInput,
  type MovementsQuery,
  type ReceiveBatchInput,
} from '../validation/stock-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

/** US-INV-002/003: batches, stock-in, adjustments and the movement ledger. */
export function RegisterStockRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get(
    '/inventory/items/:id/batches',
    Authorize('inventory.read'),
    Validate({ params: IdParamsSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, { id: string }>(req);
      SendOk(res, services.batches.ListForItem(params.id));
    },
  );

  router.post(
    '/inventory/items/:id/batches',
    Authorize('inventory.manage'),
    Validate({ params: IdParamsSchema, body: ReceiveBatchSchema }),
    (req, res) => {
      const { params, body } = GetValidated<ReceiveBatchInput, unknown, { id: string }>(req);
      SendOk(res, services.stock.ReceiveStock(ActorFrom(req), params.id, body), {}, 201);
    },
  );

  router.post(
    '/inventory/stock/adjust',
    Authorize('inventory.manage'),
    Validate({ body: AdjustStockSchema }),
    (req, res) => {
      const { body } = GetValidated<AdjustStockInput>(req);
      SendOk(res, services.stock.AdjustStock(ActorFrom(req), body));
    },
  );

  router.get(
    '/inventory/movements',
    Authorize('inventory.read'),
    Validate({ query: MovementsQuerySchema }),
    (req, res) => {
      const { query } = GetValidated<unknown, MovementsQuery>(req);
      const { rows, total } = services.stock.ListMovements(query);
      SendOk(res, rows, { page: query.page, pageSize: query.pageSize, total });
    },
  );
}
