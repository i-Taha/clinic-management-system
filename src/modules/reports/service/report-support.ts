import type { ClockPort } from '../../../shared/contracts';
import type { ReportQueryGateway } from '../repository/report-query-gateway';
import type { ReportFilters } from '../validation/report-schemas';
import type { DoctorDirectory } from './doctor-directory';
import { AddDays, LocalDate } from './dates';
import type { FilterValue, ReportName, ReportResult } from '../types/report-types';
import { REPORT_TITLES } from './report-access';

export const DEFAULT_RANGE_DAYS = 30;
export const DEFAULT_NEAR_EXPIRY_DAYS = 30;
export const NEAR_EXPIRY_SETTING_KEY = 'inventory.nearExpiryDays';

/** What every report service needs; built once in `index.ts`. */
export interface ReportDeps {
  gateway: ReportQueryGateway;
  directory: DoctorDirectory;
  clock: ClockPort;
  /** Near-expiry window in days (INV setting, default 30). */
  NearExpiryDays(): number;
}

export function Today(clock: ClockPort): string {
  return LocalDate(clock.Now());
}

/** Date range with defaults: the last 30 days up to today (inclusive). */
export function ResolveRange(filters: ReportFilters, clock: ClockPort): { from: string; to: string } {
  const to = filters.to ?? Today(clock);
  const from = filters.from ?? AddDays(to, -(DEFAULT_RANGE_DAYS - 1));
  return { from, to };
}

export function UnavailableNote(source: string): string {
  return `${source} data is not available in this installation yet.`;
}

/** Skeleton of a report result; services fill `summary` and `sections`. */
export function NewResult(
  name: ReportName,
  clock: ClockPort,
  filters: Record<string, FilterValue>,
): ReportResult {
  return {
    name,
    title: REPORT_TITLES[name],
    generatedAt: clock.NowIso(),
    filters,
    available: true,
    unavailableNote: null,
    summary: [],
    sections: [],
  };
}

export function MarkUnavailable(result: ReportResult, note: string): ReportResult {
  return { ...result, available: false, unavailableNote: note, summary: [], sections: [] };
}
