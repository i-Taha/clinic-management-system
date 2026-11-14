import type { AuditRow } from '../types/audit-types';

/** PHI-minimal export columns (G-04): no source IP, no hashes. Summaries are PHI-free by BR-AUD-04. */
export const EXPORT_COLUMNS: ReadonlyArray<{
  header: string;
  Value: (row: AuditRow) => string | number | null;
}> = [
  { header: 'seq', Value: (row) => row.seq },
  { header: 'id', Value: (row) => row.id },
  { header: 'occurred_at', Value: (row) => row.occurredAt },
  { header: 'user_id', Value: (row) => row.userId },
  { header: 'role_id', Value: (row) => row.roleId },
  { header: 'action', Value: (row) => row.action },
  { header: 'entity_type', Value: (row) => row.entityType },
  { header: 'entity_id', Value: (row) => row.entityId },
  { header: 'outcome', Value: (row) => row.outcome },
  { header: 'summary', Value: (row) => row.summary },
  { header: 'reason', Value: (row) => row.reason },
  { header: 'break_glass_id', Value: (row) => row.breakGlassId },
];

/** Escapes one CSV cell (RFC 4180) and neutralises spreadsheet formula injection. */
export function EscapeCsvCell(value: string | number | null): string {
  if (value === null) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function CsvHeaderLine(): string {
  return `${EXPORT_COLUMNS.map((column) => column.header).join(',')}\r\n`;
}

export function CsvRowLine(row: AuditRow): string {
  return `${EXPORT_COLUMNS.map((column) => EscapeCsvCell(column.Value(row))).join(',')}\r\n`;
}
