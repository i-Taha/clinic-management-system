import type { Request, Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { AuditExporter } from '../service/audit-exporter';
import type { AuditQueryService } from '../service/audit-query-service';
import type { AuditVerifier } from '../service/audit-verifier';
import type { AuditActor, AuditFilter } from '../types/audit-types';
import {
  exportQuerySchema,
  integrityStatusQuerySchema,
  listQuerySchema,
  verifyQuerySchema,
  type ExportQuery,
  type ListQuery,
  type VerifyQuery,
} from '../validation/audit-schemas';

export interface AuditRouteServices {
  query: AuditQueryService;
  verifier: AuditVerifier;
  exporter: AuditExporter;
}

function ActorOf(req: Request): AuditActor {
  return {
    userId: req.session?.userId ?? null,
    username: req.session?.username ?? null,
    roleId: req.session?.roleId ?? null,
    sourceIp: req.sourceIp,
  };
}

function ToFilter(query: ListQuery | ExportQuery): AuditFilter {
  const filter: AuditFilter = {};
  if (query.userId) filter.userId = query.userId;
  if (query.action) filter.action = query.action;
  if (query.entityType) filter.entityType = query.entityType;
  if (query.entityId) filter.entityId = query.entityId;
  if (query.outcome) filter.outcome = query.outcome;
  if (query.from) filter.from = query.from;
  if (query.to) filter.to = query.to;
  return filter;
}

/** Only GET routes exist: the audit API offers no way to change or delete entries (BR-AUD-02). */
export function BuildAuditRouter(ctx: ModuleContext, services: AuditRouteServices): Router {
  const { Authorize, Validate, SendOk } = ctx.http;
  const router = ctx.http.CreateRouter();

  router.get('/audit', Authorize('audit.read'), Validate({ query: listQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, ListQuery>(req);
    const page = services.query.List(ToFilter(query), query.limit, query.after, ActorOf(req));
    SendOk(res, page, { pageSize: query.limit ?? 50 });
  });

  router.get(
    '/audit/integrity-status',
    Authorize('audit.read'),
    Validate({ query: integrityStatusQuerySchema }),
    (_req, res) => SendOk(res, services.query.GetIntegrityStatus()),
  );

  router.get(
    '/audit/verify',
    Authorize('audit.verify'),
    Validate({ query: verifyQuerySchema }),
    (req, res) => {
      const { query } = GetValidated<unknown, VerifyQuery>(req);
      SendOk(res, services.verifier.Verify(query, ActorOf(req)));
    },
  );

  router.get(
    '/audit/export',
    Authorize('audit.export'),
    Validate({ query: exportQuerySchema }),
    (req, res) => {
      const { query } = GetValidated<unknown, ExportQuery>(req);
      const stamp = ctx.clock.NowIso().slice(0, 10);
      let started = false;
      // Headers are set lazily so a rejected export (e.g. too many rows) still returns a normal JSON error.
      const Send = (chunk: string): void => {
        if (!started) {
          started = true;
          res.status(200);
          res.setHeader('Content-Type', 'text/csv; charset=utf-8');
          res.setHeader('Content-Disposition', `attachment; filename="audit-export-${stamp}.csv"`);
          res.setHeader('Cache-Control', 'no-store');
        }
        res.write(chunk);
      };
      services.exporter.Export(ToFilter(query), query.reason, ActorOf(req), Send);
      res.end();
    },
  );

  return router;
}
