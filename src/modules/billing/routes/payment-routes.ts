import type { Request, Router } from 'express';
import { AppError, GetValidated } from '../../../shared/http';
import {
  DecideRefundSchema,
  IdempotencyKeySchema,
  IdParamsSchema,
  ListRefundsQuerySchema,
  RecordPaymentSchema,
  RequestRefundSchema,
  type DecideRefundInput,
  type ListRefundsQuery,
  type RecordPaymentInput,
  type RequestRefundInput,
} from '../validation/billing-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

function IdempotencyKeyFrom(req: Request): string | null {
  const raw = req.header('Idempotency-Key');
  if (raw === undefined) return null;
  const parsed = IdempotencyKeySchema.safeParse(raw);
  if (!parsed.success) {
    throw AppError.Validation('Validation failed', {
      'Idempotency-Key': ['Use 8-100 letters, digits, dot, dash, underscore or colon'],
    });
  }
  return parsed.data;
}

/** US-BIL-004..006: payments (cash, SIMULATED card) and refunds with separation of duties. */
export function RegisterPaymentRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;
  const { payments, refunds } = services;

  router.post(
    '/invoices/:id/payments',
    Authorize('payments.record'),
    Validate({ params: IdParamsSchema, body: RecordPaymentSchema }),
    (req, res) => {
      const { params, body } = GetValidated<RecordPaymentInput, unknown, { id: string }>(req);
      const outcome = payments.Record(ActorFrom(req), params.id, body, IdempotencyKeyFrom(req));
      SendOk(res, outcome, {}, outcome.replayed ? 200 : 201);
    },
  );

  router.post(
    '/payments/:id/refunds',
    Authorize('refunds.request'),
    Validate({ params: IdParamsSchema, body: RequestRefundSchema }),
    (req, res) => {
      const { params, body } = GetValidated<RequestRefundInput, unknown, { id: string }>(req);
      SendOk(res, refunds.Request(ActorFrom(req), params.id, body), {}, 201);
    },
  );

  router.get('/refunds', Authorize('refunds.approve'), Validate({ query: ListRefundsQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, ListRefundsQuery>(req);
    SendOk(res, refunds.List(ActorFrom(req), query.status));
  });

  router.post(
    '/refunds/:id/approve',
    Authorize('refunds.approve'),
    Validate({ params: IdParamsSchema, body: DecideRefundSchema }),
    (req, res) => {
      const { params, body } = GetValidated<DecideRefundInput, unknown, { id: string }>(req);
      SendOk(res, refunds.Approve(ActorFrom(req), params.id, body));
    },
  );

  router.post(
    '/refunds/:id/reject',
    Authorize('refunds.approve'),
    Validate({ params: IdParamsSchema, body: DecideRefundSchema }),
    (req, res) => {
      const { params, body } = GetValidated<DecideRefundInput, unknown, { id: string }>(req);
      SendOk(res, refunds.Reject(ActorFrom(req), params.id, body));
    },
  );
}
