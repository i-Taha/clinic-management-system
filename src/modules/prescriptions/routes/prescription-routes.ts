import type { Router } from 'express';
import { z } from 'zod';
import { GetValidated } from '../../../shared/http';
import {
  CancelSchema,
  CheckSchema,
  CreatePrescriptionSchema,
  IdParamsSchema,
  IssueSchema,
  ListPrescriptionsQuerySchema,
  UpdatePrescriptionSchema,
  type CancelInput,
  type CheckInput,
  type CreatePrescriptionInput,
  type IssueInput,
  type ListPrescriptionsQuery,
  type UpdatePrescriptionInput,
} from '../validation/rx-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

type IdParams = { id: string };
const DrugQuerySchema = z.object({ q: z.string().trim().min(2, 'Type at least 2 characters').max(100) }).strict();
const MAX_DRUG_HITS = 20;

/** US-RX-001..003: prescriptions. Static paths (`/prescriptions/drugs`, `/check`) are registered before `/:id`. */
export function RegisterPrescriptionRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get('/prescriptions/drugs', Authorize('rx.write'), Validate({ query: DrugQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, { q: string }>(req);
    SendOk(res, services.catalogue.Search(query.q, MAX_DRUG_HITS));
  });

  router.post('/prescriptions/check', Authorize('rx.write'), Validate({ body: CheckSchema }), (req, res) => {
    const { body } = GetValidated<CheckInput>(req);
    SendOk(res, services.prescriptions.Check(ActorFrom(req), body));
  });

  router.post('/prescriptions', Authorize('rx.write'), Validate({ body: CreatePrescriptionSchema }), (req, res) => {
    const { body } = GetValidated<CreatePrescriptionInput>(req);
    SendOk(res, services.prescriptions.CreateDraft(ActorFrom(req), body), {}, 201);
  });

  router.get('/prescriptions', Authorize('rx.read'), Validate({ query: ListPrescriptionsQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, ListPrescriptionsQuery>(req);
    const { items, total } = services.queries.List(ActorFrom(req), query);
    SendOk(res, items, { page: query.page, pageSize: query.pageSize, total });
  });

  router.get('/prescriptions/:id', Authorize('rx.read'), Validate({ params: IdParamsSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, IdParams>(req);
    SendOk(res, services.queries.Get(ActorFrom(req), params.id));
  });

  router.get('/prescriptions/:id/print', Authorize('rx.print'), Validate({ params: IdParamsSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, IdParams>(req);
    SendOk(res, services.queries.Print(ActorFrom(req), params.id));
  });

  router.patch(
    '/prescriptions/:id',
    Authorize('rx.write'),
    Validate({ params: IdParamsSchema, body: UpdatePrescriptionSchema }),
    (req, res) => {
      const { params, body } = GetValidated<UpdatePrescriptionInput, unknown, IdParams>(req);
      SendOk(res, services.prescriptions.Update(ActorFrom(req), params.id, body));
    },
  );

  router.post(
    '/prescriptions/:id/issue',
    Authorize('rx.write'),
    Validate({ params: IdParamsSchema, body: IssueSchema }),
    (req, res) => {
      const { params, body } = GetValidated<IssueInput, unknown, IdParams>(req);
      SendOk(res, services.prescriptions.Issue(ActorFrom(req), params.id, body));
    },
  );

  router.post(
    '/prescriptions/:id/cancel',
    Authorize('rx.write'),
    Validate({ params: IdParamsSchema, body: CancelSchema }),
    (req, res) => {
      const { params, body } = GetValidated<CancelInput, unknown, IdParams>(req);
      SendOk(res, services.prescriptions.Cancel(ActorFrom(req), params.id, body));
    },
  );

  router.get('/visits/:id/prescriptions', Authorize('rx.read'), Validate({ params: IdParamsSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, IdParams>(req);
    const { items } = services.queries.List(ActorFrom(req), { page: 1, pageSize: 100, visitId: params.id });
    SendOk(res, items);
  });
}
