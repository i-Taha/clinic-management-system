import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import express, { type Express } from 'express';
import { CreateFixedClock, type AuditEventInput, type SessionContext } from '../../../shared/contracts';
import { FieldCipher } from '../../../shared/crypto';
import { OpenDatabase, WithTransaction, type Db } from '../../../shared/db';
import type { ClinicEventMap, ClinicEventName } from '../../../shared/events';
import { CreateAccessControl, ErrorHandler, SendOk, Validate } from '../../../shared/http';
import type { ClinicModule, ModuleContext } from '../../../shared/module-api';
import { ICD10_SAMPLE, ICD10_SAMPLE_SOURCE } from '../data/icd10-sample';
import { BuildVisitsModule } from '../module-factory';
import type { VisServices } from '../service/build-services';
import type { AppointmentInfo, ExternalPorts } from '../types/external-ports';

export const DOCTOR_USER = 'user-doctor';
export const DOCTOR2_USER = 'user-doctor2';
export const NURSE_USER = 'user-nurse';
export const DOCTOR_STAFF = 'staff-doctor';
export const DOCTOR2_STAFF = 'staff-doctor2';
export const PATIENT_ID = 'patient-1';

const DOCTOR_PERMISSIONS = [
  'visits.read', 'visits.start', 'visits.write', 'vitals.write', 'diagnoses.write', 'notes.write', 'notes.sign', 'notes.addendum',
];
export const ROLE_PERMISSIONS: Record<string, string[]> = {
  doctor: DOCTOR_PERMISSIONS,
  doctor2: DOCTOR_PERMISSIONS,
  nurse: ['visits.read', 'visits.start', 'vitals.write'],
  receptionist: ['appointments.read'],
  billing: [],
  pharmacist: [],
};
const USER_OF_ROLE: Record<string, string> = { doctor: DOCTOR_USER, doctor2: DOCTOR2_USER, nurse: NURSE_USER };

export interface PublishedEvent {
  name: ClinicEventName;
  payload: ClinicEventMap[ClinicEventName];
}

export interface Harness {
  module: ClinicModule;
  services: VisServices;
  db: Db;
  app: Express;
  ctx: ModuleContext;
  audit: AuditEventInput[];
  events: PublishedEvent[];
  settings: Map<string, string | number | boolean>;
  appointments: Map<string, AppointmentInfo>;
  appointmentsDown: { value: boolean };
  patients: { existing: Set<string>; inactive: Set<string>; failBanner: { value: boolean } };
  cipher: FieldCipher;
  noteMacKey: Buffer;
}

/** In-memory VIS: real migration (with stub foreign tables), fake audit/settings/PAT/APT/AUT ports, Express app. */
export function CreateHarness(options: { seedIcd10?: boolean; auditFails?: () => boolean } = {}): Harness {
  const db = OpenDatabase(':memory:');
  db.exec(`CREATE TABLE users (id TEXT PRIMARY KEY);
           CREATE TABLE patients (id TEXT PRIMARY KEY);
           CREATE TABLE appointments (id TEXT PRIMARY KEY);
           CREATE TABLE staff_profiles (id TEXT PRIMARY KEY);
           CREATE TABLE fake_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, summary TEXT);`);
  db.exec(readFileSync(resolve(process.cwd(), 'database', 'migrations', 'VIS', '001-init.sql'), 'utf8'));
  for (const user of [DOCTOR_USER, DOCTOR2_USER, NURSE_USER]) db.prepare('INSERT INTO users (id) VALUES (?)').run(user);
  for (const staff of [DOCTOR_STAFF, DOCTOR2_STAFF]) db.prepare('INSERT INTO staff_profiles (id) VALUES (?)').run(staff);
  db.prepare('INSERT INTO patients (id) VALUES (?)').run(PATIENT_ID);
  db.prepare('INSERT INTO patients (id) VALUES (?)').run('patient-2');
  db.prepare("INSERT INTO appointments (id) VALUES ('appt-1'), ('appt-2')").run();
  if (options.seedIcd10 !== false) {
    const insert = db.prepare('INSERT INTO icd10_codes (code, description, is_active, source) VALUES (?, ?, 1, ?)');
    for (const entry of ICD10_SAMPLE) insert.run(entry.code, entry.description, ICD10_SAMPLE_SOURCE);
  }

  const audit: AuditEventInput[] = [];
  const events: PublishedEvent[] = [];
  const settings = new Map<string, string | number | boolean>();
  const appointments = new Map<string, AppointmentInfo>([
    ['appt-1', { id: 'appt-1', patientId: PATIENT_ID, doctorId: DOCTOR_STAFF, status: 'checked_in' }],
    ['appt-2', { id: 'appt-2', patientId: 'patient-2', doctorId: DOCTOR_STAFF, status: 'scheduled' }],
  ]);
  const appointmentsDown = { value: false };
  const patients = { existing: new Set([PATIENT_ID, 'patient-2']), inactive: new Set<string>(), failBanner: { value: false } };
  let idCounter = 0;

  const auditPort = {
    Record(event: AuditEventInput, handle?: Db): void {
      if (options.auditFails?.()) throw new Error('audit unavailable');
      audit.push(event);
      (handle ?? db).prepare('INSERT INTO fake_audit (action, summary) VALUES (?, ?)').run(event.action, event.summary ?? null);
    },
  };
  const access = CreateAccessControl(() => auditPort);
  const cipher = new FieldCipher(Buffer.alloc(32, 7));
  const noteMacKey = Buffer.alloc(32, 9);

  const ctx = {
    code: 'VIS',
    db,
    logger: { Debug: () => undefined, Info: () => undefined, Warn: () => undefined, Error: () => undefined },
    clock: CreateFixedClock('2026-11-14T09:00:00.000Z'),
    ids: { NewId: () => `00000000-0000-4000-8000-${String(++idCounter).padStart(12, '0')}` },
    ports: {
      audit: auditPort,
      settings: {
        GetSetting: (key: string) => settings.get(key) ?? null,
        GetSettingOr: <T extends string | number | boolean>(key: string, fallback: T): T => (settings.get(key) as T | undefined) ?? fallback,
        GetModuleState: () => 'enabled' as const,
      },
    },
    http: { CreateRouter: () => express.Router(), Authorize: access.Authorize, RequireSession: access.RequireSession, Validate, SendOk },
    crypto: { cipher, keys: { noteMacKey } },
    WithTransaction: <T>(work: (handle: Db) => T): T => WithTransaction(db, work),
    Publish: <K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]) => void events.push({ name, payload }),
  } as unknown as ModuleContext;

  const ports: ExternalPorts = {
    patients: {
      Exists: (id) => patients.existing.has(id),
      IsActive: (id) => !patients.inactive.has(id),
      GetAllergies: () => {
        if (patients.failBanner.value) throw new Error('PAT down');
        return { allergyStatus: 'recorded', allergies: [{ id: 'al-1', allergen: 'SAMPLE allergen', reaction: null, severity: 'unknown' }] };
      },
      GetDisplayName: () => {
        if (patients.failBanner.value) throw new Error('PAT down');
        return 'Sample, Pat';
      },
    },
    appointments: {
      GetAppointment: (id) => {
        if (appointmentsDown.value) throw new Error('APT down');
        return appointments.get(id) ?? null;
      },
    },
    staff: {
      GetStaffProfile: (id) =>
        id === DOCTOR_STAFF || id === DOCTOR2_STAFF
          ? { id, userId: id === DOCTOR_STAFF ? DOCTOR_USER : DOCTOR2_USER, displayName: `Dr ${id}`, isDoctor: true }
          : null,
      FindDoctorName: (userId) => (userId === DOCTOR_USER ? 'Dr One' : userId === DOCTOR2_USER ? 'Dr Two' : null),
    },
  };

  const { module, services } = BuildVisitsModule(ctx, ports);
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const role = req.header('x-test-role');
    if (role) {
      const session: SessionContext = {
        sessionId: 's1',
        userId: USER_OF_ROLE[role] ?? `user-${role}`,
        username: role,
        displayName: role,
        roleId: role,
        permissions: ROLE_PERMISSIONS[role] ?? [],
        csrfTokenHash: 'x',
        mustChangePassword: false,
        idleTimeoutSeconds: 900,
      };
      req.session = session;
    }
    next();
  });
  app.use('/api/v1', module.router as express.Router);
  app.use(ErrorHandler());

  return { db, app, ctx, audit, events, settings, appointments, appointmentsDown, patients, cipher, noteMacKey, module, services };
}

export function Count(harness: Harness, table: string): number {
  if (!/^[a-z_0-9]+$/.test(table)) throw new Error('bad table');
  return (harness.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}

export function ActionsOf(harness: Harness): string[] {
  return harness.audit.map((event) => event.action);
}
