import { describe, expect, it } from 'vitest';
import { CreateDefaultPorts, DatabaseSystemActorSource } from '../adapters/default-adapters';
import { OpenDatabase } from '../../../shared/db';

function UsersDb() {
  const db = OpenDatabase(':memory:');
  db.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT, role_id TEXT, is_active INTEGER, created_at TEXT)`);
  return db;
}

describe('default adapters', () => {
  it('prefers the active admin account as owner of system-created drafts', () => {
    const db = UsersDb();
    db.prepare("INSERT INTO users VALUES ('u1', 'billing1', 'billing', 1, '2026-01-01')").run();
    db.prepare("INSERT INTO users VALUES ('u2', 'admin', 'admin', 1, '2026-01-02')").run();
    db.prepare("INSERT INTO users VALUES ('u3', 'old', 'admin', 0, '2026-01-00')").run();
    expect(new DatabaseSystemActorSource(db).GetSystemUserId()).toBe('u2');
  });

  it('falls back to any active user, and is null when there is none', () => {
    const db = UsersDb();
    expect(new DatabaseSystemActorSource(db).GetSystemUserId()).toBeNull();
    db.prepare("INSERT INTO users VALUES ('u1', 'billing1', 'billing', 1, '2026-01-01')").run();
    expect(new DatabaseSystemActorSource(db).GetSystemUserId()).toBe('u1');
  });

  it('wires the real public interfaces of VIS and PAT and the SIMULATED terminal', () => {
    const ports = CreateDefaultPorts(UsersDb());
    expect(typeof ports.visits.GetVisitSummaryForBilling).toBe('function');
    expect(typeof ports.patients.PatientExists).toBe('function');
    expect(typeof ports.patients.GetPatientDisplayName).toBe('function');
    expect(ports.terminal.isSimulated).toBe(true);
    expect(() => ports.patients.PatientExists('x')).toThrow('not initialized');
  });
});
