import type { ColumnKind, ReportCell } from './reports-api';

/** Amounts are integer cents; no currency symbol is assumed (the clinic's currency is a settings matter). */
export function FormatCents(cents: number): string {
  return (cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function FormatValue(value: number | null, kind: ColumnKind): string {
  if (value === null) return '-';
  return kind === 'money' ? FormatCents(value) : value.toLocaleString();
}

export function FormatCell(value: ReportCell | undefined, kind: ColumnKind): string {
  if (value === null || value === undefined) return '';
  return typeof value === 'number' ? FormatValue(value, kind) : value;
}

/** Local YYYY-MM-DD for date inputs. */
export function ToDateInput(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function DaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return ToDateInput(date);
}
