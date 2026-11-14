import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ReportName } from '../types/report-types';
import {
  ExportQuerySchema,
  OutstandingQuerySchema,
  PatientsQuerySchema,
  PrintBodySchema,
  RangeQuerySchema,
  ReportNameParamsSchema,
  RevenueQuerySchema,
  StockQuerySchema,
  type ExportQuery,
  type PrintBody,
  type ReportFilters,
} from '../validation/report-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

const VIEW_QUERIES = [
  ['appointments', RangeQuerySchema],
  ['patients', PatientsQuerySchema],
  ['revenue', RevenueQuerySchema],
  ['outstanding', OutstandingQuerySchema],
  ['stock', StockQuerySchema],
] as const;

/** Only the report filters of an export request (not `format` / `reason`). */
function ToFilters(query: ExportQuery): ReportFilters {
  const { from, to, doctorId, groupBy, asOf, withinDays } = query;
  const filters: ReportFilters = { from, to, doctorId, groupBy, asOf, withinDays };
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined)) as ReportFilters;
}

/** US-RPT-002..005: report pages (reports.view) and CSV export / print audit (reports.export). */
export function RegisterReportRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get('/reports', Authorize('reports.view'), (req, res) => {
    SendOk(res, services.reports.Catalog(ActorFrom(req)));
  });

  for (const [name, schema] of VIEW_QUERIES) {
    router.get(`/reports/${name}`, Authorize('reports.view'), Validate({ query: schema }), (req, res) => {
      const { query } = GetValidated<unknown, ReportFilters>(req);
      SendOk(res, services.reports.Run(ActorFrom(req), name, query));
    });
  }

  router.get(
    '/reports/:name/export',
    Authorize('reports.export'),
    Validate({ params: ReportNameParamsSchema, query: ExportQuerySchema }),
    (req, res) => {
      const { params, query } = GetValidated<unknown, ExportQuery, { name: ReportName }>(req);
      const exported = services.exports.ExportCsv(ActorFrom(req), params.name, ToFilters(query), query.reason);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      res.send(exported.csv);
    },
  );

  router.post(
    '/reports/:name/print',
    Authorize('reports.export'),
    Validate({ params: ReportNameParamsSchema, body: PrintBodySchema }),
    (req, res) => {
      const { params, body } = GetValidated<PrintBody, unknown, { name: ReportName }>(req);
      SendOk(res, services.exports.RecordPrint(ActorFrom(req), params.name, body.reason));
    },
  );
}
