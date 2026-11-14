import { api, ApiError } from '../../../shared/ui-kit';

export type ColumnKind = 'text' | 'int' | 'money';
export type ReportCell = string | number | null;

export interface ReportColumn {
  key: string;
  label: string;
  kind: ColumnKind;
}

export interface SectionPaging {
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export interface ReportSection {
  id: string;
  title: string;
  columns: ReportColumn[];
  rows: Array<Record<string, ReportCell>>;
  paging?: SectionPaging;
}

export interface SummaryItem {
  label: string;
  value: number;
  kind: ColumnKind;
}

export interface ReportResult {
  name: string;
  title: string;
  generatedAt: string;
  filters: Record<string, string | number | null>;
  available: boolean;
  unavailableNote: string | null;
  summary: SummaryItem[];
  sections: ReportSection[];
}

export interface ReportCatalogEntry {
  name: string;
  title: string;
  description: string;
  canExport: boolean;
}

export interface WidgetItem {
  label: string;
  value: number;
  kind: ColumnKind;
}

export interface Widget {
  id: string;
  title: string;
  kind: 'stat' | 'breakdown';
  available: boolean;
  unavailableNote: string | null;
  value: number | null;
  valueKind: ColumnKind;
  items: WidgetItem[];
}

export interface Dashboard {
  roleId: string;
  generatedAt: string;
  cached: boolean;
  ttlSeconds: number;
  widgets: Widget[];
}

/** Filters the report pages can send; empty values are omitted. */
export type ReportParams = Record<string, string>;

export function ToQuery(params: ReportParams): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  const text = query.toString();
  return text ? `?${text}` : '';
}

export async function GetDashboard(): Promise<Dashboard> {
  return (await api.Get<Dashboard>('/dashboard')).data;
}

export async function GetCatalog(): Promise<ReportCatalogEntry[]> {
  return (await api.Get<ReportCatalogEntry[]>('/reports')).data;
}

export async function GetReport(name: string, params: ReportParams): Promise<ReportResult> {
  return (await api.Get<ReportResult>(`/reports/${name}${ToQuery(params)}`)).data;
}

export async function RecordPrint(name: string, reason: string): Promise<void> {
  await api.Post(`/reports/${name}/print`, { reason });
}

async function ToApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string; fieldErrors?: Record<string, string[]> };
  } | null;
  const error = body?.error;
  return new ApiError(
    response.status,
    error?.code ?? 'HTTP_ERROR',
    error?.message ?? `Export failed (${response.status})`,
    error?.fieldErrors,
  );
}

/** Downloads the CSV through fetch so server messages (reason missing, row cap) can be shown instead of a JSON page. */
export async function DownloadCsv(name: string, params: ReportParams, reason: string): Promise<void> {
  const query = ToQuery({ ...params, format: 'csv', reason });
  let response: Response;
  try {
    response = await fetch(`/api/v1/reports/${name}/export${query}`, { credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the clinic application. Is it still running?');
  }
  if (!response.ok) throw await ToApiError(response);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = `report-${name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
