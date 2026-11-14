import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ReportQueryPort } from '../../../shared/contracts';
import { OpenDatabase, RunMigrations, type Db } from '../../../shared/db';
import { RegisterReportQueries } from '../reports/report-queries';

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
function AddVisit(db: Db, patientId: string, doctorId: string, startedAt: string, endedAt: string | null): void {
  counter += 1;
  db.prepare(
    `INSERT INTO visits (id, patient_id, doctor_id, status, started_at, ended_at, created_by, created_at, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'u', ?, 'u', ?)`,
  ).run(`v${counter}`, patientId, doctorId, endedAt ? 'completed' : 'open', startedAt, endedAt, startedAt, startedAt);
}

describe('VIS report queries', () => {
  it('registers visits.summary and retention.lastEncounterByPatient under module VIS', () => {
    const { ports } = Setup();
    expect([...ports.keys()].sort()).toEqual(['retention.lastEncounterByPatient', 'visits.summary']);
    expect([...ports.values()].every((port) => port.moduleCode === 'VIS')).toBe(true);
  });

  it('returns the most recent encounter per patient (ID only, no clinical content)', () => {
    const { db, ports } = Setup();
    AddVisit(db, 'p1', 'd1', '2020-01-05T09:00:00.000Z', '2020-01-05T09:30:00.000Z');
    AddVisit(db, 'p1', 'd1', '2024-03-01T09:00:00.000Z', '2024-03-01T09:20:00.000Z');
    AddVisit(db, 'p2', 'd1', '2026-11-14T08:00:00.000Z', null);
    const rows = ports.get('retention.lastEncounterByPatient')?.Execute({});
    expect(rows).toEqual([
      { patientId: 'p1', lastEncounterAt: '2024-03-01T09:20:00.000Z' },
      { patientId: 'p2', lastEncounterAt: '2026-11-14T08:00:00.000Z' },
    ]);
  });

  it('summarises started, completed and open visits, optionally per doctor', () => {
    const { db, ports } = Setup();
    AddVisit(db, 'p1', 'd1', '2026-11-14T08:00:00.000Z', '2026-11-14T08:30:00.000Z');
    AddVisit(db, 'p2', 'd2', '2026-11-14T09:00:00.000Z', null);
    AddVisit(db, 'p3', 'd1', '2026-11-10T09:00:00.000Z', '2026-11-10T09:30:00.000Z');
    const query = ports.get('visits.summary');
    expect(query?.Execute({ from: '2026-11-14', to: '2026-11-14' })).toEqual({
      startedInRange: 2,
      completedInRange: 1,
      openNow: 1,
    });
    expect(query?.Execute({ from: '2026-11-14', to: '2026-11-14', doctorId: 'd1' })).toEqual({
      startedInRange: 1,
      completedInRange: 1,
      openNow: 0,
    });
    expect(() => query?.Execute({ from: '14/11/2026', to: '2026-11-14' })).toThrow();
  });
});
