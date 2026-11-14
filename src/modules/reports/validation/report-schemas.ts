import { z } from 'zod';
import { DaysBetween, IsIsoDate } from '../service/dates';
import { REPORT_NAMES } from '../types/report-types';

export const MAX_RANGE_DAYS = 366;
export const MIN_REASON_LENGTH = 5;
export const MAX_REASON_LENGTH = 200;

const isoDate = z.string().refine(IsIsoDate, 'Use a valid date (YYYY-MM-DD)');
const idText = z.string().trim().min(1).max(64);

const rangeShape = {
  from: isoDate.optional(),
  to: isoDate.optional(),
  doctorId: idText.optional(),
};

/** BR/AC-RPT-002-2: an end date before the start date is rejected with a message. */
function CheckRange(value: { from?: string; to?: string }, ctx: z.RefinementCtx): void {
  if (!value.from || !value.to) return;
  if (value.to < value.from) {
    ctx.addIssue({ code: 'custom', path: ['to'], message: 'End date must be on or after the start date' });
  } else if (DaysBetween(value.from, value.to) >= MAX_RANGE_DAYS) {
    ctx.addIssue({ code: 'custom', path: ['to'], message: `Choose a range of at most ${MAX_RANGE_DAYS} days` });
  }
}

export const RangeQuerySchema = z.object(rangeShape).strict().superRefine(CheckRange);
export const PatientsQuerySchema = z.object({ from: rangeShape.from, to: rangeShape.to }).strict().superRefine(CheckRange);
export const RevenueQuerySchema = z
  .object({ from: rangeShape.from, to: rangeShape.to, groupBy: z.enum(['day', 'service', 'doctor']).default('day') })
  .strict()
  .superRefine(CheckRange);
export const OUTSTANDING_DEFAULT_PAGE_SIZE = 50;
export const OUTSTANDING_MAX_PAGE_SIZE = 200;
export const OutstandingQuerySchema = z
  .object({
    asOf: isoDate.optional(),
    page: z.coerce.number({ error: 'page must be a number' }).int().min(1, 'page must be at least 1').max(10_000).default(1),
    pageSize: z.coerce
      .number({ error: 'pageSize must be a number' })
      .int()
      .min(1, 'pageSize must be at least 1')
      .max(OUTSTANDING_MAX_PAGE_SIZE, `pageSize must be at most ${OUTSTANDING_MAX_PAGE_SIZE}`)
      .default(OUTSTANDING_DEFAULT_PAGE_SIZE),
  })
  .strict();
export const StockQuerySchema = z.object({ withinDays: z.coerce.number().int().min(1).max(365).optional() }).strict();

const reasonField = z
  .string()
  .trim()
  .min(MIN_REASON_LENGTH, `Give a reason of at least ${MIN_REASON_LENGTH} characters`)
  .max(MAX_REASON_LENGTH);

/** Export carries the filters of every report plus the mandatory reason (G-04). */
export const ExportQuerySchema = z
  .object({
    ...rangeShape,
    groupBy: z.enum(['day', 'service', 'doctor']).optional(),
    asOf: isoDate.optional(),
    withinDays: StockQuerySchema.shape.withinDays,
    format: z.literal('csv'),
    reason: reasonField,
  })
  .strict()
  .superRefine(CheckRange);

export const PrintBodySchema = z.object({ reason: reasonField }).strict();
export const ReportNameParamsSchema = z.object({ name: z.enum(REPORT_NAMES) }).strict();
export const WidgetParamsSchema = z.object({ widgetId: z.string().trim().min(1).max(40) }).strict();

export type RangeQuery = z.infer<typeof RangeQuerySchema>;
export type RevenueQuery = z.infer<typeof RevenueQuerySchema>;
export type OutstandingQuery = z.infer<typeof OutstandingQuerySchema>;
export type StockQuery = z.infer<typeof StockQuerySchema>;
export type ExportQuery = z.infer<typeof ExportQuerySchema>;
export type PrintBody = z.infer<typeof PrintBodySchema>;

/** Filters accepted by any report (the union of the per-report queries). */
export interface ReportFilters {
  from?: string;
  to?: string;
  doctorId?: string;
  groupBy?: 'day' | 'service' | 'doctor';
  asOf?: string;
  withinDays?: number;
  /** Paging of the row list (outstanding report screen only); absent for exports, which carry every row. */
  page?: number;
  pageSize?: number;
}
