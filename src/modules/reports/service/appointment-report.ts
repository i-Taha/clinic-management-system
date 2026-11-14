import { AppError } from '../../../shared/http';
import { appointmentDayRows, QUERY } from '../types/query-contract';
import type { Actor, ReportColumn, ReportResult, ReportRow } from '../types/report-types';
import type { ReportFilters } from '../validation/report-schemas';
import { DOCTOR_ROLE } from './report-access';
import { MarkUnavailable, NewResult, ResolveRange, UnavailableNote, type ReportDeps } from './report-support';

const STATUS_DEFS = [
  ['scheduled', 'Scheduled'],
  ['checked_in', 'Checked in'],
  ['in_consultation', 'In consultation'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
  ['no_show', 'No-show'],
] as const;

export const APPOINTMENT_STATUSES = STATUS_DEFS.map(([status]) => status);

const COLUMNS: ReportColumn[] = [
  { key: 'day', label: 'Day', kind: 'text' },
  ...STATUS_DEFS.map(([status, label]): ReportColumn => ({ key: status, label, kind: 'int' })),
  { key: 'total', label: 'Total', kind: 'int' },
];

/** Doctors only see their own appointments: the doctor filter is forced to the caller's staff profile. */
function ScopeDoctor(deps: ReportDeps, actor: Actor, requested: string | undefined): string | null | undefined {
  if (actor.roleId !== DOCTOR_ROLE) return requested;
  const own = deps.directory.DoctorIdForUser(actor.userId);
  if (own === null) return null;
  if (requested !== undefined && requested !== own) throw AppError.Forbidden();
  return own;
}

function BuildRows(source: Array<{ day: string; status: string; count: number }>): ReportRow[] {
  const days = new Map<string, ReportRow>();
  for (const entry of source) {
    const row =
      days.get(entry.day) ??
      Object.fromEntries([['day', entry.day], ...APPOINTMENT_STATUSES.map((status) => [status, 0]), ['total', 0]]);
    if (entry.status in row) row[entry.status] = Number(row[entry.status]) + entry.count;
    row.total = Number(row.total) + entry.count;
    days.set(entry.day, row);
  }
  return [...days.values()].sort((a, b) => String(a.day).localeCompare(String(b.day)));
}

/** US-RPT-002: appointment counts by day and status for a date range (AC-RPT-002-1). */
export function RunAppointmentReport(deps: ReportDeps, actor: Actor, filters: ReportFilters): ReportResult {
  const range = ResolveRange(filters, deps.clock);
  const doctorId = ScopeDoctor(deps, actor, filters.doctorId);
  const result = NewResult('appointments', deps.clock, { ...range, doctorId: doctorId ?? null });
  if (doctorId === null) return MarkUnavailable(result, 'Your doctor profile could not be found.');
  const rows = deps.gateway.Run(QUERY.appointmentsCountByDay, appointmentDayRows, {
    ...range,
    ...(doctorId ? { doctorId } : {}),
  });
  if (rows === null) return MarkUnavailable(result, UnavailableNote('Appointment'));
  const tableRows = BuildRows(rows);
  const totals = (key: string): number => tableRows.reduce((sum, row) => sum + Number(row[key]), 0);
  return {
    ...result,
    summary: [
      { label: 'Appointments', value: totals('total'), kind: 'int' },
      ...STATUS_DEFS.map(([status, label]) => ({ label, value: totals(status), kind: 'int' as const })),
    ],
    sections: [{ id: 'byDay', title: 'Appointments per day', columns: COLUMNS, rows: tableRows }],
  };
}
