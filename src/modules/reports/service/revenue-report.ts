import { paymentMethodRows, QUERY, revenueRows, type RevenueRows } from '../types/query-contract';
import type { ReportColumn, ReportResult, ReportSection } from '../types/report-types';
import type { ReportFilters } from '../validation/report-schemas';
import { MarkUnavailable, NewResult, ResolveRange, UnavailableNote, type ReportDeps } from './report-support';

type GroupBy = 'day' | 'service' | 'doctor';

const QUERY_BY_GROUP: Record<GroupBy, string> = {
  day: QUERY.billingRevenueByDay,
  service: QUERY.billingRevenueByService,
  doctor: QUERY.billingRevenueByDoctor,
};

const GROUP_LABEL: Record<GroupBy, string> = { day: 'Day', service: 'Service', doctor: 'Doctor' };

function Columns(groupBy: GroupBy): ReportColumn[] {
  return [
    { key: 'group', label: GROUP_LABEL[groupBy], kind: 'text' },
    { key: 'gross', label: 'Payments received', kind: 'money' },
    { key: 'refunds', label: 'Approved refunds', kind: 'money' },
    { key: 'net', label: 'Net revenue', kind: 'money' },
  ];
}

/** Net = payments minus APPROVED refunds (AC-RPT-003-2); BIL supplies gross and refund totals per group. */
function ToRows(deps: ReportDeps, groupBy: GroupBy, rows: RevenueRows): ReportSection['rows'] {
  return rows.map((row) => ({
    group: (groupBy === 'doctor' ? (row.label ?? deps.directory.NameFor(row.key)) : row.label) ?? row.key,
    gross: row.grossCents,
    refunds: row.refundsCents,
    net: row.grossCents - row.refundsCents,
  }));
}

function MethodSection(deps: ReportDeps, range: { from: string; to: string }): ReportSection | null {
  const methods = deps.gateway.Run(QUERY.billingPaymentsByMethod, paymentMethodRows, range);
  if (methods === null) return null;
  return {
    id: 'byMethod',
    title: 'Payments by method',
    columns: [
      { key: 'method', label: 'Method', kind: 'text' },
      { key: 'count', label: 'Payments', kind: 'int' },
      { key: 'amount', label: 'Amount', kind: 'money' },
    ],
    rows: methods.map((row) => ({ method: row.method, count: row.count, amount: row.amountCents })),
  };
}

/** US-RPT-003: revenue by day, service or doctor. Degrades to "not available" until BIL registers its queries. */
export function RunRevenueReport(deps: ReportDeps, filters: ReportFilters): ReportResult {
  const range = ResolveRange(filters, deps.clock);
  const groupBy: GroupBy = filters.groupBy ?? 'day';
  const result = NewResult('revenue', deps.clock, { ...range, groupBy });
  const source = deps.gateway.Run(QUERY_BY_GROUP[groupBy], revenueRows, range);
  if (source === null) return MarkUnavailable(result, UnavailableNote('Billing'));
  const rows = ToRows(deps, groupBy, source);
  const sum = (key: 'gross' | 'refunds' | 'net'): number => rows.reduce((total, row) => total + Number(row[key]), 0);
  const methods = MethodSection(deps, range);
  return {
    ...result,
    summary: [
      { label: 'Payments received', value: sum('gross'), kind: 'money' },
      { label: 'Approved refunds', value: sum('refunds'), kind: 'money' },
      { label: 'Net revenue', value: sum('net'), kind: 'money' },
    ],
    sections: [
      { id: 'revenue', title: `Revenue by ${GROUP_LABEL[groupBy].toLowerCase()}`, columns: Columns(groupBy), rows },
      ...(methods ? [methods] : []),
    ],
  };
}
