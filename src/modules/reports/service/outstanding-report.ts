import { outstandingInvoiceRows, QUERY } from '../types/query-contract';
import type { ReportResult, ReportRow, SectionPaging, SummaryItem } from '../types/report-types';
import type { ReportFilters } from '../validation/report-schemas';
import { DaysBetween } from './dates';
import { MarkUnavailable, NewResult, Today, UnavailableNote, type ReportDeps } from './report-support';

/** Ageing buckets by days since the invoice was issued (display grouping only; no payment-term rules implied). */
const BUCKETS: ReadonlyArray<{ label: string; max: number }> = [
  { label: '0-30 days', max: 30 },
  { label: '31-60 days', max: 60 },
  { label: '61-90 days', max: 90 },
  { label: 'Over 90 days', max: Number.POSITIVE_INFINITY },
];

export function BucketFor(ageDays: number): string {
  return BUCKETS.find((bucket) => ageDays <= bucket.max)?.label ?? 'Over 90 days';
}

function PageOf(rows: ReportRow[], filters: ReportFilters): { rows: ReportRow[]; paging?: SectionPaging } {
  if (filters.pageSize === undefined) return { rows };
  const page = filters.page ?? 1;
  const start = (page - 1) * filters.pageSize;
  const slice = rows.slice(start, start + filters.pageSize);
  return { rows: slice, paging: { page, pageSize: filters.pageSize, total: rows.length, hasMore: start + slice.length < rows.length } };
}

/** US-RPT-003: unpaid invoice balances with ageing. Invoice number and amounts only (no patient identity). */
export function RunOutstandingReport(deps: ReportDeps, filters: ReportFilters): ReportResult {
  const asOf = filters.asOf ?? Today(deps.clock);
  const result = NewResult('outstanding', deps.clock, { asOf });
  const source = deps.gateway.Run(QUERY.billingOutstandingInvoices, outstandingInvoiceRows, { asOf });
  if (source === null) return MarkUnavailable(result, UnavailableNote('Billing'));
  const rows = source
    .map((invoice) => {
      const ageDays = Math.max(0, DaysBetween(invoice.issuedAt.slice(0, 10), asOf));
      return {
        invoiceNumber: invoice.invoiceNumber,
        issuedOn: invoice.issuedAt.slice(0, 10),
        ageDays,
        bucket: BucketFor(ageDays),
        balance: invoice.balanceCents,
      };
    })
    .sort((a, b) => b.ageDays - a.ageDays || a.invoiceNumber.localeCompare(b.invoiceNumber));
  const summary: SummaryItem[] = [
    { label: 'Outstanding invoices', value: rows.length, kind: 'int' },
    { label: 'Total outstanding', value: rows.reduce((sum, row) => sum + row.balance, 0), kind: 'money' },
    ...BUCKETS.map((bucket) => ({
      label: bucket.label,
      value: rows.filter((row) => row.bucket === bucket.label).reduce((sum, row) => sum + row.balance, 0),
      kind: 'money' as const,
    })),
  ];
  const paged = PageOf(rows, filters);
  return {
    ...result,
    summary,
    sections: [
      {
        id: 'invoices',
        title: 'Outstanding invoices',
        columns: [
          { key: 'invoiceNumber', label: 'Invoice', kind: 'text' },
          { key: 'issuedOn', label: 'Issued', kind: 'text' },
          { key: 'ageDays', label: 'Age (days)', kind: 'int' },
          { key: 'bucket', label: 'Ageing', kind: 'text' },
          { key: 'balance', label: 'Balance', kind: 'money' },
        ],
        rows: paged.rows,
        ...(paged.paging ? { paging: paged.paging } : {}),
      },
    ],
  };
}
