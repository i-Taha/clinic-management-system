import { api } from '../../../shared/ui-kit';
import type { AuditFilter, AuditPage, IntegrityStatus, VerifyResult } from '../types/audit-types';

export type { AuditFilter, AuditPage, AuditRow, IntegrityStatus, VerifyResult } from '../types/audit-types';

export function BuildQueryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

export async function FetchAuditPage(filter: AuditFilter, after?: number): Promise<AuditPage> {
  const result = await api.Get<AuditPage>(`/audit${BuildQueryString({ ...filter, after })}`);
  return result.data;
}

export async function FetchIntegrityStatus(): Promise<IntegrityStatus> {
  return (await api.Get<IntegrityStatus>('/audit/integrity-status')).data;
}

export async function RunVerification(): Promise<VerifyResult> {
  return (await api.Get<VerifyResult>('/audit/verify')).data;
}

/** URL of the CSV download (browser navigation keeps the session cookie; the server answers with an attachment). */
export function BuildExportUrl(filter: AuditFilter, reason: string): string {
  return `/api/v1/audit/export${BuildQueryString({ ...filter, reason })}`;
}

/** Date inputs (yyyy-mm-dd) to the inclusive UTC instants the API expects. */
export function DayStartIso(day: string): string | undefined {
  return day ? `${day}T00:00:00.000Z` : undefined;
}

export function DayEndIso(day: string): string | undefined {
  return day ? `${day}T23:59:59.999Z` : undefined;
}
