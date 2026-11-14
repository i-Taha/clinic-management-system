import { dayCountRows, patientTotals, QUERY } from '../types/query-contract';
import type { ReportResult, SummaryItem } from '../types/report-types';
import type { ReportFilters } from '../validation/report-schemas';
import { MarkUnavailable, NewResult, ResolveRange, UnavailableNote, type ReportDeps } from './report-support';

/** US-RPT-002: new patient registrations per day (counts only, no patient data). */
export function RunPatientReport(deps: ReportDeps, filters: ReportFilters): ReportResult {
  const range = ResolveRange(filters, deps.clock);
  const result = NewResult('patients', deps.clock, range);
  const rows = deps.gateway.Run(QUERY.patientsRegisteredByDay, dayCountRows, range);
  if (rows === null) return MarkUnavailable(result, UnavailableNote('Patient'));
  const totals = deps.gateway.Run(QUERY.patientsTotals, patientTotals);
  const summary: SummaryItem[] = [
    { label: 'Registered in range', value: rows.reduce((sum, row) => sum + row.count, 0), kind: 'int' },
  ];
  if (totals) {
    summary.push({ label: 'All patients', value: totals.total, kind: 'int' });
    summary.push({ label: 'Active patients', value: totals.active, kind: 'int' });
  }
  return {
    ...result,
    summary,
    sections: [
      {
        id: 'byDay',
        title: 'Registrations per day',
        columns: [
          { key: 'day', label: 'Day', kind: 'text' },
          { key: 'registered', label: 'Registered', kind: 'int' },
        ],
        rows: rows.map((row) => ({ day: row.day, registered: row.count })),
      },
    ],
  };
}
