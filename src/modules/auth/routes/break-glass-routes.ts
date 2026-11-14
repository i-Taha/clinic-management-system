import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { AuthServices } from '../service/auth-services';
import type { ReviewOutcome } from '../types/auth-types';
import {
  emptyBodySchema,
  idParamsSchema,
  listBreakGlassQuerySchema,
  reviewBreakGlassBodySchema,
  startBreakGlassBodySchema,
} from '../validation/auth-schemas';
import { GetRequestMeta } from './auth-routes';

interface IdParams {
  id: string;
}

/** Break-glass endpoints (flag `security.breakGlassEnabled`, default off). */
export function RegisterBreakGlassRoutes(router: Router, ctx: ModuleContext, services: AuthServices): void {
  const { http } = ctx;
  const { breakGlass } = services;

  router.post(
    '/break-glass',
    http.Authorize('breakglass.use'),
    http.Validate({ body: startBreakGlassBodySchema }),
    (req, res) => {
      if (!req.session) return;
      const { body } = GetValidated<{ patientId: string; reason: string }>(req);
      const event = breakGlass.Begin(req.session, body.patientId, body.reason, GetRequestMeta(req));
      http.SendOk(res, { breakGlassId: event.id, expiresAt: event.expiresAt }, {}, 201);
    },
  );

  router.post(
    '/break-glass/:id/end',
    http.Authorize('breakglass.use'),
    http.Validate({ params: idParamsSchema, body: emptyBodySchema }),
    (req, res) => {
      if (!req.session) return;
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      breakGlass.End(req.session, params.id, GetRequestMeta(req));
      http.SendOk(res, {});
    },
  );

  router.get(
    '/break-glass',
    http.Authorize('breakglass.review'),
    http.Validate({ query: listBreakGlassQuerySchema }),
    (req, res) => {
      const { query } = GetValidated<unknown, { reviewed?: boolean; page: number; pageSize: number }>(req);
      const result = breakGlass.List(query.reviewed ?? null, query.page, query.pageSize);
      http.SendOk(res, result.items, { page: query.page, pageSize: query.pageSize, total: result.total });
    },
  );

  router.post(
    '/break-glass/:id/review',
    http.Authorize('breakglass.review'),
    http.Validate({ params: idParamsSchema, body: reviewBreakGlassBodySchema }),
    (req, res) => {
      if (!req.session) return;
      const { params, body } = GetValidated<{ outcome: ReviewOutcome; note?: string }, unknown, IdParams>(
        req,
      );
      http.SendOk(
        res,
        breakGlass.Review(req.session, params.id, body.outcome, body.note, GetRequestMeta(req)),
      );
    },
  );
}
