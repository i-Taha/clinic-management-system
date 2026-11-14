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

function AddPrescription(db: Db, id: string, status: string, issuedAt: string | null, doctorId = 'doc-1'): void {
  db.prepare(
    `INSERT INTO prescriptions (id, visit_id, patient_id, doctor_id, status, issued_at, created_by, created_at, updated_at)
     VALUES (?, 'v', 'p', ?, ?, ?, 'u', '2026-11-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z')`,
  ).run(id, doctorId, status, issuedAt);
}

function AddLine(db: Db, prescriptionId: string, lineNo: number, quantity: number, dispensed: number): void {
  db.prepare(
    `INSERT INTO prescription_lines (id, prescription_id, line_no, drug_name, dose, frequency, duration_days, quantity, dispensed_quantity)
     VALUES (?, ?, ?, 'Drug', '1', 'daily', 5, ?, ?)`,
  ).run(`${prescriptionId}-${lineNo}`, prescriptionId, lineNo, quantity, dispensed);
}

describe('RX report queries', () => {
  it('registers the documented names under module RX', () => {
    const { ports } = Setup();
    expect([...ports.keys()].sort()).toEqual(['prescriptions.issuedByDay', 'prescriptions.pendingDispense']);
    expect([...ports.values()].every((port) => port.moduleCode === 'RX')).toBe(true);
  });

  it('counts issued, partly dispensed and dispensed prescriptions per day; skips draft and cancelled', () => {
    const { db, ports } = Setup();
    AddPrescription(db, 'a', 'issued', '2026-11-10T09:00:00.000Z');
    AddPrescription(db, 'b', 'dispensed', '2026-11-10T12:00:00.000Z');
    AddPrescription(db, 'c', 'partially_dispensed', '2026-11-11T12:00:00.000Z');
    AddPrescription(db, 'd', 'cancelled', '2026-11-11T12:00:00.000Z');
    AddPrescription(db, 'e', 'draft', null);
    AddPrescription(db, 'f', 'issued', '2026-11-20T12:00:00.000Z');
    const rows = ports.get('prescriptions.issuedByDay')?.Execute({ from: '2026-11-10', to: '2026-11-12' });
    expect(rows).toEqual([
      { day: '2026-11-10', count: 2 },
      { day: '2026-11-11', count: 1 },
    ]);
  });

  it('filters by doctor id when given', () => {
    const { db, ports } = Setup();
    AddPrescription(db, 'a', 'issued', '2026-11-10T09:00:00.000Z', 'doc-1');
    AddPrescription(db, 'b', 'issued', '2026-11-10T09:00:00.000Z', 'doc-2');
    const rows = ports
      .get('prescriptions.issuedByDay')
      ?.Execute({ from: '2026-11-10', to: '2026-11-10', doctorId: 'doc-2' });
    expect(rows).toEqual([{ day: '2026-11-10', count: 1 }]);
  });

  it('returns an empty list for an empty range', () => {
    const { ports } = Setup();
    expect(ports.get('prescriptions.issuedByDay')?.Execute({ from: '2026-11-10', to: '2026-11-10' })).toEqual([]);
  });

  it('counts prescriptions that still have undispensed lines', () => {
    const { db, ports } = Setup();
    AddPrescription(db, 'open', 'issued', '2026-11-10T09:00:00.000Z');
    AddLine(db, 'open', 1, 10, 0);
    AddPrescription(db, 'partial', 'partially_dispensed', '2026-11-10T09:00:00.000Z');
    AddLine(db, 'partial', 1, 10, 4);
    AddPrescription(db, 'done', 'dispensed', '2026-11-10T09:00:00.000Z');
    AddLine(db, 'done', 1, 10, 10);
    AddPrescription(db, 'cancelled', 'cancelled', '2026-11-10T09:00:00.000Z');
    AddLine(db, 'cancelled', 1, 10, 0);
    AddPrescription(db, 'draft', 'draft', null);
    AddLine(db, 'draft', 1, 10, 0);
    expect(ports.get('prescriptions.pendingDispense')?.Execute({})).toEqual({ count: 2 });
  });

  it('rejects malformed dates', () => {
    const { ports } = Setup();
    const params = { from: 'x OR 1=1', to: '2026-11-12' };
    expect(() => ports.get('prescriptions.issuedByDay')?.Execute(params)).toThrow();
  });

  it('is a no-op when the context has no registry', () => {
    const db = OpenDatabase(':memory:');
    expect(() => RegisterReportQueries({ db } as never)).not.toThrow();
  });
});
