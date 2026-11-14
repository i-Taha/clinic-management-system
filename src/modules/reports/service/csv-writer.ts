import type { ColumnKind, ReportCell, ReportResult, ReportSection } from '../types/report-types';

const FORMULA_START = /^[=+\-@\t\r]/;

/** Money is stored as integer cents; CSV shows a plain decimal amount (no currency symbol). */
export function FormatMoney(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/**
 * One CSV cell (RFC 4180). Text starting with = + - @ TAB or CR gets a leading apostrophe so spreadsheets never
 * evaluate it as a formula (TC-RPT-011). Numbers come from typed numeric columns and need no neutralising.
 */
export function CsvCell(value: ReportCell, kind: ColumnKind): string {
  if (value === null) return '';
  if (typeof value === 'number') return kind === 'money' ? FormatMoney(value) : String(value);
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function Line(cells: string[]): string {
  return `${cells.join(',')}\r\n`;
}

function SectionLines(section: ReportSection): string {
  const header = Line(section.columns.map((column) => CsvCell(column.label, 'text')));
  const body = section.rows.map((row) =>
    Line(section.columns.map((column) => CsvCell(row[column.key] ?? null, column.kind))),
  );
  return Line([CsvCell(section.title, 'text')]) + header + body.join('');
}

/** Whole report as CSV: title, filters, summary, then each section separated by a blank line. */
export function ReportToCsv(result: ReportResult): string {
  const filters = Object.entries(result.filters)
    .map(([key, value]) => `${key}=${value ?? ''}`)
    .join('; ');
  const head =
    Line([CsvCell(result.title, 'text')]) +
    Line([CsvCell(`Filters: ${filters}`, 'text')]) +
    Line([CsvCell(`Generated: ${result.generatedAt}`, 'text')]);
  const summary = result.summary.map((item) => Line([CsvCell(item.label, 'text'), CsvCell(item.value, item.kind)])).join('');
  return [head, summary, ...result.sections.map(SectionLines)].filter((part) => part !== '').join('\r\n');
}

export function CountRows(result: ReportResult): number {
  return result.sections.reduce((sum, section) => sum + section.rows.length, 0);
}
