import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import {
  CreateInvoiceSchema,
  IdParamsSchema,
  ListInvoicesQuerySchema,
  UpdateInvoiceSchema,
  VoidInvoiceSchema,
  type CreateInvoiceInput,
  type ListInvoicesQuery,
  type UpdateInvoiceInput,
  type VoidInvoiceInput,
} from '../validation/billing-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

/** US-BIL-002, US-BIL-003, US-BIL-007: invoices (draft, discount and tax, issue, void, print). */
export function RegisterInvoiceRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;
  const { invoices, print } = services;

  router.post('/invoices', Authorize('invoices.create'), Validate({ body: CreateInvoiceSchema }), (req, res) => {
    const { body } = GetValidated<CreateInvoiceInput>(req);
    SendOk(res, invoices.CreateManual(ActorFrom(req), body), {}, 201);
  });

  router.get('/invoices', Authorize('billing.read'), Validate({ query: ListInvoicesQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, ListInvoicesQuery>(req);
    const { rows, total } = invoices.List(ActorFrom(req), query);
    SendOk(res, rows, { page: query.page, pageSize: query.pageSize, total });
  });

  router.get('/invoices/:id', Authorize('billing.read'), Validate({ params: IdParamsSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, { id: string }>(req);
    SendOk(res, invoices.Get(ActorFrom(req), params.id));
  });

  router.patch(
    '/invoices/:id',
    Authorize('invoices.create'),
    Validate({ params: IdParamsSchema, body: UpdateInvoiceSchema }),
    (req, res) => {
      const { params, body } = GetValidated<UpdateInvoiceInput, unknown, { id: string }>(req);
      SendOk(res, invoices.Update(ActorFrom(req), params.id, body));
    },
  );

  router.post('/invoices/:id/issue', Authorize('invoices.issue'), Validate({ params: IdParamsSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, { id: string }>(req);
    SendOk(res, invoices.Issue(ActorFrom(req), params.id));
  });

  router.post(
    '/invoices/:id/void',
    Authorize('invoices.void'),
    Validate({ params: IdParamsSchema, body: VoidInvoiceSchema }),
    (req, res) => {
      const { params, body } = GetValidated<VoidInvoiceInput, unknown, { id: string }>(req);
      SendOk(res, invoices.Void(ActorFrom(req), params.id, body));
    },
  );

  router.get('/invoices/:id/print', Authorize('billing.print'), Validate({ params: IdParamsSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, { id: string }>(req);
    SendOk(res, print.Build(ActorFrom(req), params.id));
  });
}
