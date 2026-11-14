import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ReportQueryPort } from '../../../shared/contracts';
import { OpenDatabase, RunMigrations } from '../../../shared/db';
import { RegisterReportQueries } from '../reports/report-queries';

describe('AUT report queries', () => {
  it('registers staff.doctorNames and returns only doctors with display names', () => {
    const db = OpenDatabase(':memory:');
    RunMigrations(db, resolve(process.cwd(), 'database', 'migrations'));
    const ports = new Map<string, ReportQueryPort>();
    const reports = {
      Register: (port: ReportQueryPort) => void ports.set(port.name, port),
      List: () => [],
      Find: () => undefined,
    };
    RegisterReportQueries({ db, reports });
    db.prepare("INSERT INTO roles (id, name, description) VALUES ('doctor', 'doctor', 'd'), ('nurse', 'nurse', 'n')").run();
    const insertUser = db.prepare(
      `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'x', 't', 't', 't')`,
    );
    insertUser.run('u1', 'doc', 'Dr. Sample', 'doctor');
    insertUser.run('u2', 'nur', 'Nurse Sample', 'nurse');
    const insertProfile = db.prepare(
      "INSERT INTO staff_profiles (id, user_id, is_doctor, created_at, updated_at) VALUES (?, ?, ?, 't', 't')",
    );
    insertProfile.run('s1', 'u1', 1);
    insertProfile.run('s2', 'u2', 0);
    const query = ports.get('staff.doctorNames');
    expect(query?.moduleCode).toBe('AUT');
    expect(query?.Execute({})).toEqual([{ doctorId: 's1', userId: 'u1', displayName: 'Dr. Sample' }]);
  });
});
