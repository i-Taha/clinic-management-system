export const REPORT_NAMES = ['appointments', 'patients', 'revenue', 'outstanding', 'stock'] as const;
export type ReportName = (typeof REPORT_NAMES)[number];

export type ColumnKind = 'text' | 'int' | 'money';
export type ReportCell = string | number | null;
export type ReportRow = Record<string, ReportCell>;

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
  rows: ReportRow[];
  /** Present only when `rows` is one page of a longer list; summary figures still cover every row. */
  paging?: SectionPaging;
}

export interface SummaryItem {
  label: string;
  value: number;
  kind: ColumnKind;
}

export type FilterValue = string | number | null;

/** Aggregate report result (no PHI): one shape for screen, print and CSV. */
export interface ReportResult {
  name: ReportName;
  title: string;
  generatedAt: string;
  filters: Record<string, FilterValue>;
  /** False when the owning module's query is not registered or failed: the UI shows `unavailableNote`. */
  available: boolean;
  unavailableNote: string | null;
  summary: SummaryItem[];
  sections: ReportSection[];
}

export interface ReportCatalogEntry {
  name: ReportName;
  title: string;
  description: string;
  canExport: boolean;
}

export type WidgetKind = 'stat' | 'breakdown';

export interface WidgetItem {
  label: string;
  value: number;
  kind: ColumnKind;
}

export interface Widget {
  id: string;
  title: string;
  kind: WidgetKind;
  available: boolean;
  unavailableNote: string | null;
  /** Headline number (null when unavailable). `valueKind` tells the UI how to format it. */
  value: number | null;
  valueKind: ColumnKind;
  items: WidgetItem[];
}

export interface DashboardView {
  roleId: string;
  generatedAt: string;
  /** True when served from the 30 s cache. */
  cached: boolean;
  ttlSeconds: number;
  widgets: Widget[];
}

/** The signed-in caller as seen by RPT services (from the session, never from the request body). */
export interface Actor {
  userId: string;
  username: string;
  roleId: string;
  sourceIp: string | null;
  permissions: readonly string[];
}
