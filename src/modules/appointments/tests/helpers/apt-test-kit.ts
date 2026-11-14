import { randomUUID } from 'node:crypto';
import express, { type Express } from 'express';
import { resolve } from 'node:path';
import request from 'supertest';
import { LoadConfig } from '../../../../shared/config';
import {
  CreateFixedClock,
  uuidGenerator,
  type AuditEventInput,
  type SessionContext,
} from '../../../../shared/contracts';
import { BlindIndex, DeriveKeys, FieldCipher } from '../../../../shared/crypto';
import { OpenDatabase, RunMigrations, WithTransaction, type Db } from '../../../../shared/db';
import { EventBus, type ClinicEventMap, type ClinicEventName } from '../../../../shared/events';
import {
  CreateAccessControl,
  ErrorHandler,
  SendOk,
  Validate,
  type AuthorizeHandler,
} from '../../../../shared/http';
import { CaptureLogs, ConfigureLogging, GetLogger } from '../../../../shared/logger';
import type { ClinicModule, ModuleContext } from '../../../../shared/module-api';
import { BuildAppointmentsModule, type AptModuleHandle } from '../../module-factory';
import { LocalDateTime } from '../../types/time-utils';
import type { DoctorDirectoryPort, PatientDirectoryPort } from '../../types/appointment-types';

ConfigureLogging({ level: 'error', toConsole: false });
CaptureLogs([]);

/** Monday 2026-11-16 08:00 in the machine's local time zone (the clinic-local clock the module uses). */
export const TODAY = '2026-11-16';
export const TOMORROW = '2026-11-17';
export const NOW_LOCAL = LocalDateTime(TODAY, '08:00');
export const SATURDAY = '2026-11-21';

/** Local wall-clock "HH:MM" on `date` as the UTC ISO instant the API uses. */
export function At(date: string, time: string): string {
  return LocalDateTime(date, time).toISOString();
}

export const ROLE_PERMISSIONS: Record<string, string[]> = Object.fromEntries([
  ['admin', ['appointments.read', 'appointments.cancel', 'schedules.manage']],
  ['doctor', ['appointments.read']],
  ['nurse', ['appointments.read', 'queue.manage']],
  ['receptionist', ['appointments.read', 'appointments.book', 'appointments.cancel', 'queue.manage']],
  ['billing_clerk', []],
  ['nobody', []],
]);

export function UserIdFor(role: string): string {
  return `user-${role}`;
}

export interface RecordedAudit {
  event: AuditEventInput;
  inTransaction: boolean;
}

export interface FakePatient {
  id: string;
  active: boolean;
  name: string;
}

export interface AptKit {
  db: Db;
  ctx: ModuleContext;
  module: ClinicModule;
  handle: AptModuleHandle;
  app: Express;
  audits: RecordedAudit[];
  published: Array<{ name: ClinicEventName; payload: unknown }>;
  settings: Map<string, string | number | boolean>;
  cipher: FieldCipher;
  clock: ReturnType<typeof CreateFixedClock>;
  bus: EventBus;
  patients: Map<string, FakePatient>;
  doctorIds: string[];
  /** Creates a patient row (FK target) and registers it with the fake PAT directory. */
  AddPatient(overrides?: Partial<FakePatient>): FakePatient;
  /** Replaces the weekly rules through the service (Mon-Fri 09:00-12:00, 15 min by default). */
  OpenDoctor(doctorId: string, rules?: Array<Record<string, unknown>>): void;
  Actions(): string[];
}

function SeedStaff(db: Db, now: string): string[] {
  for (const role of Object.keys(ROLE_PERMISSIONS)) {
    db.prepare('INSERT INTO roles (id, name, description) VALUES (?, ?, ?)').run(role, role, 'test role');
    db.prepare(
      `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'x', ?, ?, ?)`,
    ).run(UserIdFor(role), `${role}-user`, `Test ${role}`, role, now, now, now);
  }
  const doctorIds: string[] = [];
  for (const name of ['doc1', 'doc2']) {
    const userId = `user-${name}`;
    db.prepare(
      `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
       VALUES (?, ?, ?, 'doctor', 'x', ?, ?, ?)`,
    ).run(userId, name, `Dr. ${name}`, now, now, now);
    const profileId = randomUUID();
    db.prepare(
      `INSERT INTO staff_profiles (id, user_id, is_doctor, created_at, updated_at) VALUES (?, ?, 1, ?, ?)`,
    ).run(profileId, userId, now, now);
    doctorIds.push(profileId);
  }
  return doctorIds;
}

export const DEFAULT_RULES = [1, 2, 3, 4, 5].map((weekday) => ({
  weekday,
  startTime: '09:00',
  endTime: '12:00',
  slotMinutes: 15,
  effectiveFrom: '2026-01-01',
}));

/** Real in-memory SQLite with the real migrations and crypto; fake audit/settings/PAT/AUT collaborators. */
export function CreateAptKit(): AptKit {
  const db = OpenDatabase(':memory:');
  const report = RunMigrations(db, resolve(process.cwd(), 'database', 'migrations'));
  if (!report.coreOk) throw new Error('test migrations failed');
  const clock = CreateFixedClock(NOW_LOCAL.toISOString());
  const doctorIds = SeedStaff(db, clock.NowIso());

  const keys = DeriveKeys(Buffer.alloc(32, 5));
  const cipher = new FieldCipher(keys.phiKey, keys.keyId);
  const audits: RecordedAudit[] = [];
  const published: AptKit['published'] = [];
  const settings = new Map<string, string | number | boolean>();
  const bus = new EventBus();
  const patients = new Map<string, FakePatient>();
  const audit = {
    Record: (event: AuditEventInput, auditDb?: Db) => {
      audits.push({ event, inTransaction: auditDb?.inTransaction === true });
    },
  };
  const access = CreateAccessControl(() => audit);

  const ctx = {
    code: 'APT',
    config: LoadConfig({ appRoot: process.cwd(), env: { NODE_ENV: 'test' }, skipEnvFile: true }),
    db,
    logger: GetLogger('apt-test'),
    events: bus,
    ports: {
      audit,
      settings: {
        GetSetting: (key: string) => settings.get(key) ?? null,
        GetSettingOr: <T extends string | number | boolean>(key: string, fallback: T): T =>
          (settings.get(key) as T | undefined) ?? fallback,
        GetModuleState: () => 'enabled' as const,
      },
      session: { ResolveSession: () => ({ kind: 'none' as const }) },
      prescriptionReader: {},
      prescriptionDispenseCallback: {},
    },
    clock,
    ids: uuidGenerator,
    http: {
      CreateRouter: () => express.Router(),
      Authorize: access.Authorize as (permission: string) => AuthorizeHandler,
      RequireSession: access.RequireSession,
      Validate,
      SendOk,
    },
    crypto: { cipher, blindIndex: new BlindIndex(keys.blindIndexKey), passwordHasher: {}, keys },
    reports: { Register: () => undefined, List: () => [], Find: () => undefined },
    WithTransaction: <T>(work: (handle: Db) => T): T => WithTransaction(db, work),
    Publish: <K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]): void => {
      published.push({ name, payload });
      bus.Publish(name, payload);
    },
  } as unknown as ModuleContext;

  const patientDirectory: PatientDirectoryPort = {
    Exists: (id) => patients.has(id),
    IsActive: (id) => patients.get(id)?.active === true,
    DisplayName: (id) => patients.get(id)?.name ?? null,
  };
  const doctorDirectory: DoctorDirectoryPort = {
    Find: (id) => (doctorIds.includes(id) ? { id, name: `Dr. ${id.slice(0, 4)}` } : null),
  };
  const handle = BuildAppointmentsModule(ctx, patientDirectory, doctorDirectory);
  for (const subscription of handle.module.subscriptions ?? []) {
    bus.Subscribe(subscription.event, 'APT', subscription.handler as never);
  }

  const Session = (role: string): SessionContext => ({
    sessionId: `s-${role}`,
    userId: UserIdFor(role),
    username: `${role}-user`,
    displayName: `Test ${role}`,
    roleId: role,
    permissions: ROLE_PERMISSIONS[role] ?? [],
    csrfTokenHash: 'x',
    mustChangePassword: false,
    idleTimeoutSeconds: 900,
  });
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const role = req.header('x-test-role');
    req.requestId = 'req-test';
    req.sourceIp = '127.0.0.1';
    if (role) req.session = Session(role);
    next();
  });
  app.use('/api/v1', handle.module.router as express.Router);
  app.use(ErrorHandler());

  return {
    db,
    ctx,
    module: handle.module,
    handle,
    app,
    audits,
    published,
    settings,
    cipher,
    clock,
    bus,
    patients,
    doctorIds,
    AddPatient(overrides = {}) {
      const patient: FakePatient = { id: randomUUID(), active: true, name: 'Anderson, Amelia', ...overrides };
      db.prepare(
        `INSERT INTO patients (id, mrn, first_name_enc, last_name_enc, birth_date_enc, sex, first_name_bidx,
           last_name_bidx, last_name_prefix_bidx, birth_date_bidx, created_at, created_by, updated_at, updated_by)
         VALUES (?, ?, 'x', 'x', 'x', 'U', 'x', 'x', 'x', 'x', ?, ?, ?, ?)`,
      ).run(patient.id, `MRN-${patient.id}`, clock.NowIso(), UserIdFor('receptionist'), clock.NowIso(), UserIdFor('receptionist'));
      patients.set(patient.id, patient);
      return patient;
    },
    OpenDoctor(doctorId, rules = DEFAULT_RULES) {
      handle.services.schedules.SetSchedule(
        doctorId,
        rules as never,
        { userId: UserIdFor('admin'), username: 'admin-user', roleId: 'admin', sourceIp: null, permissions: [] },
      );
      audits.length = 0;
      published.length = 0;
    },
    Actions: () => audits.map((entry) => entry.event.action),
  };
}

export function As(kit: AptKit, role: string) {
  const base = request(kit.app);
  const apply = (test: request.Test): request.Test => test.set('x-test-role', role);
  return {
    get: (path: string) => apply(base.get(`/api/v1${path}`)),
    post: (path: string) => apply(base.post(`/api/v1${path}`)),
    put: (path: string) => apply(base.put(`/api/v1${path}`)),
    delete: (path: string) => apply(base.delete(`/api/v1${path}`)),
  };
}

/** Books through the service (receptionist) and returns the appointment id. */
export function BookDirect(kit: AptKit, patientId: string, doctorId: string, date: string, time: string): string {
  const dto = kit.handle.services.appointments.Book(
    { patientId, doctorId, startAt: At(date, time), reason: 'checkup' },
    { userId: UserIdFor('receptionist'), username: 'r', roleId: 'receptionist', sourceIp: null, permissions: [] },
  );
  return dto.id;
}
