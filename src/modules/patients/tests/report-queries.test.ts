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

function AddPatient(db: Db, id: string, createdAt: string, isActive = 1): void {
  db.prepare(
    `INSERT INTO patients (id, mrn, first_name_enc, last_name_enc, birth_date_enc, sex, first_name_bidx, last_name_bidx,
       last_name_prefix_bidx, birth_date_bidx, is_active, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, 'x', 'x', 'x', 'U', 'a', 'b', 'c', 'd', ?, ?, 'u', ?, 'u')`,
  ).run(id, `MRN-${id}`, isActive, createdAt, createdAt);
}

describe('PAT report queries', () => {
  it('registers the documented names under module PAT', () => {
    const { ports } = Setup();
    expect([...ports.keys()].sort()).toEqual(['patients.registeredByDay', 'patients.totals']);
    expect([...ports.values()].every((port) => port.moduleCode === 'PAT')).toBe(true);
  });

  it('counts registrations per day inside the inclusive range only', () => {
    const { db, ports } = Setup();
    AddPatient(db, 'p1', '2026-11-10T09:00:00.000Z');
    AddPatient(db, 'p2', '2026-11-10T15:00:00.000Z');
    AddPatient(db, 'p3', '2026-11-12T09:00:00.000Z');
    AddPatient(db, 'p4', '2026-11-13T09:00:00.000Z');
    const rows = ports.get('patients.registeredByDay')?.Execute({ from: '2026-11-10', to: '2026-11-12' });
    expect(rows).toEqual([
      { day: '2026-11-10', count: 2 },
      { day: '2026-11-12', count: 1 },
    ]);
  });

  it('returns totals with active count', () => {
    const { db, ports } = Setup();
    AddPatient(db, 'p1', '2026-11-10T09:00:00.000Z');
    AddPatient(db, 'p2', '2026-11-10T09:00:00.000Z', 0);
    expect(ports.get('patients.totals')?.Execute({})).toEqual({ total: 2, active: 1 });
  });

  it('rejects malformed dates', () => {
    const { ports } = Setup();
    expect(() => ports.get('patients.registeredByDay')?.Execute({ from: 'x; DROP', to: '2026-11-12' })).toThrow();
  });

  it('is a no-op when the context has no registry', () => {
    const db = OpenDatabase(':memory:');
    expect(() => RegisterReportQueries({ db } as never)).not.toThrow();
  });
});
