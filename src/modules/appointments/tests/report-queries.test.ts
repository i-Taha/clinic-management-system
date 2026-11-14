import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ReportQueryPort } from '../../../shared/contracts';
import { OpenDatabase, RunMigrations, type Db } from '../../../shared/db';
import { RegisterReportQueries } from '../reports/report-queries';
import { LocalDateTime } from '../types/time-utils';

function Setup(): { db: Db; ports: Map<string, ReportQueryPort> } {
  const db = OpenDatabase(':memory:');
  RunMigrations(db, resolve(process.cwd(), 'database', 'migrations'));
  db.pragma('foreign_keys = OFF');
  const ports = new Map<string, ReportQueryPort>();
  const reports = {
    Register: (port: ReportQueryPort) => void ports.set(port.name, port),
    List: () => [],
    Find: () => undefined,
  };
  RegisterReportQueries({ db, reports });
  return { db, ports };
}

let counter = 0;
function AddAppointment(db: Db, date: string, time: string, status: string, doctorId = 'doc-1'): void {
  counter += 1;
  const start = LocalDateTime(date, time);
  const end = new Date(start.getTime() + 900_000);
  db.prepare(
    `INSERT INTO appointments (id, patient_id, doctor_id, start_at, end_at, appointment_type, status, created_at,
       created_by, updated_at, updated_by) VALUES (?, 'p', ?, ?, ?, 'scheduled', ?, ?, 'u', ?, 'u')`,
  ).run(`a${counter}`, doctorId, start.toISOString(), end.toISOString(), status, start.toISOString(), start.toISOString());
}

describe('APT report queries', () => {
  it('registers the documented names under module APT', () => {
    const { ports } = Setup();
    expect([...ports.keys()].sort()).toEqual(['appointments.countByDay', 'appointments.countByStatus']);
    expect([...ports.values()].every((port) => port.moduleCode === 'APT')).toBe(true);
  });

  it('groups by clinic-local day and status, including the boundary days', () => {
    const { db, ports } = Setup();
    AddAppointment(db, '2026-11-16', '00:05', 'completed');
    AddAppointment(db, '2026-11-16', '23:50', 'cancelled', 'doc-2');
    AddAppointment(db, '2026-11-17', '09:00', 'completed');
    AddAppointment(db, '2026-11-18', '09:00', 'completed');
    const rows = ports.get('appointments.countByDay')?.Execute({ from: '2026-11-16', to: '2026-11-17' });
    expect(rows).toEqual([
      { day: '2026-11-16', status: 'cancelled', count: 1 },
      { day: '2026-11-16', status: 'completed', count: 1 },
      { day: '2026-11-17', status: 'completed', count: 1 },
    ]);
  });

  it('counts by status and scopes to one doctor', () => {
    const { db, ports } = Setup();
    AddAppointment(db, '2026-11-16', '09:00', 'scheduled');
    AddAppointment(db, '2026-11-16', '10:00', 'scheduled', 'doc-2');
    AddAppointment(db, '2026-11-16', '11:00', 'no_show', 'doc-2');
    const query = ports.get('appointments.countByStatus');
    expect(query?.Execute({ from: '2026-11-16', to: '2026-11-16' })).toEqual([
      { status: 'no_show', count: 1 },
      { status: 'scheduled', count: 2 },
    ]);
    expect(query?.Execute({ from: '2026-11-16', to: '2026-11-16', doctorId: 'doc-2' })).toEqual([
      { status: 'no_show', count: 1 },
      { status: 'scheduled', count: 1 },
    ]);
    expect(query?.Execute({ from: '2026-12-01', to: '2026-12-02' })).toEqual([]);
  });

  it('rejects malformed input', () => {
    const { ports } = Setup();
    expect(() => ports.get('appointments.countByStatus')?.Execute({ from: 'nope', to: '2026-11-16' })).toThrow();
  });
});
