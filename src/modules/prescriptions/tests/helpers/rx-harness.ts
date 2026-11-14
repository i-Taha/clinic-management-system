import express, { type Express } from 'express';
import { resolve } from 'node:path';
import request from 'supertest';
import { LoadConfig } from '../../../../shared/config';
import { CreateFixedClock, uuidGenerator, type AuditEventInput, type SessionContext } from '../../../../shared/contracts';
import { BlindIndex, DeriveKeys, FieldCipher } from '../../../../shared/crypto';
import { OpenDatabase, RunMigrations, WithTransaction, type Db } from '../../../../shared/db';
import type { ClinicEventMap, ClinicEventName } from '../../../../shared/events';
import { CreateAccessControl, ErrorHandler, SendOk, Validate, type AuthorizeHandler } from '../../../../shared/http';
import { CaptureLogs, ConfigureLogging, GetLogger } from '../../../../shared/logger';
import type { ClinicModule, ModuleContext } from '../../../../shared/module-api';
import type { AllergySummary } from '../../../patients';
import { CreateModule } from '../..';
import type { CatalogueHit, DrugInfo, RxExternals } from '../../service/external-ports';

ConfigureLogging({ level: 'error', toConsole: false });
CaptureLogs([]);

export const TEST_NOW = '2026-11-14T10:00:00.000Z';
export const PATIENT_ID = '11111111-1111-4111-8111-111111111111';
export const VISIT_ID = '22222222-2222-4222-8222-222222222222';
export const DOCTOR_STAFF_ID = '33333333-3333-4333-8333-333333333333';
export const OTHER_DOCTOR_STAFF_ID = '44444444-4444-4444-8444-444444444444';
export const PARACETAMOL_ID = '55555555-5555-4555-8555-555555555551';
export const AMOXICILLIN_ID = '55555555-5555-4555-8555-555555555552';
export const INACTIVE_ID = '55555555-5555-4555-8555-555555555553';
export const CONTROLLED_ID = '55555555-5555-4555-8555-555555555554';

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: [],
  doctor: ['rx.read', 'rx.write', 'rx.print', 'lab.order', 'lab.read'],
  doctor2: ['rx.read', 'rx.write', 'rx.print', 'lab.order', 'lab.read'],
  nurse: ['rx.read', 'lab.read', 'lab.result'],
  pharmacist: ['rx.read', 'rx.print'],
  billingClerk: [],
  receptionist: [],
  nobody: [],
};

export function UserIdFor(role: string): string {
  return `user-${role}`;
}

export interface RecordedAudit {
  event: AuditEventInput;
  inTransaction: boolean;
}

export interface FakeWorld {
  openVisits: Set<string>;
  visitPatient: Map<string, string>;
  allergies: Map<string, AllergySummary>;
  drugs: Map<string, DrugInfo>;
  doctors: Map<string, string>;
  catalogue: CatalogueHit[];
  failing: Set<string>;
}

export interface RxHarness {
  db: Db;
  ctx: ModuleContext;
  module: ClinicModule;
  app: Express;
  audits: RecordedAudit[];
  published: Array<{ name: ClinicEventName; payload: unknown }>;
  settings: Map<string, string | number>;
  cipher: FieldCipher;
  clock: ReturnType<typeof CreateFixedClock>;
  world: FakeWorld;
  Session(role: string): SessionContext;
}

function InsertFixtures(db: Db): void {
  for (const role of Object.keys(ROLE_PERMISSIONS)) {
    db.prepare('INSERT INTO roles (id, name, description) VALUES (?, ?, ?)').run(role, role, 'test role');
    db.prepare(
      `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'x', ?, ?, ?)`,
    ).run(UserIdFor(role), `${role}-user`, `Test ${role}`, role, TEST_NOW, TEST_NOW, TEST_NOW);
  }
  for (const [staffId, role] of [
    [DOCTOR_STAFF_ID, 'doctor'],
    [OTHER_DOCTOR_STAFF_ID, 'doctor2'],
  ] as const) {
    db.prepare(
      'INSERT INTO staff_profiles (id, user_id, is_doctor, created_at, updated_at) VALUES (?, ?, 1, ?, ?)',
    ).run(staffId, UserIdFor(role), TEST_NOW, TEST_NOW);
  }
  db.prepare(
    `INSERT INTO patients (id, mrn, first_name_enc, last_name_enc, birth_date_enc, sex, first_name_bidx, last_name_bidx,
       last_name_prefix_bidx, birth_date_bidx, created_at, created_by, updated_at, updated_by)
     VALUES (?, 'MRN-000001', 'x', 'x', 'x', 'U', 'x', 'x', 'x', 'x', ?, ?, ?, ?)`,
  ).run(PATIENT_ID, TEST_NOW, UserIdFor('admin'), TEST_NOW, UserIdFor('admin'));
  db.prepare(
    `INSERT INTO visits (id, patient_id, doctor_id, status, started_at, created_by, created_at, updated_by, updated_at)
     VALUES (?, ?, ?, 'open', ?, ?, ?, ?, ?)`,
  ).run(VISIT_ID, PATIENT_ID, DOCTOR_STAFF_ID, TEST_NOW, UserIdFor('doctor'), TEST_NOW, UserIdFor('doctor'), TEST_NOW);
  for (const [id, sku, name, active] of [
    [PARACETAMOL_ID, 'SAMPLE-001', 'SAMPLE Paracetamol', 1],
    [AMOXICILLIN_ID, 'SAMPLE-003', 'SAMPLE Amoxicillin', 1],
    [INACTIVE_ID, 'SAMPLE-099', 'SAMPLE Retired item', 0],
    [CONTROLLED_ID, 'SAMPLE-098', 'SAMPLE Controlled placeholder', 1],
  ] as const) {
    db.prepare(
      `INSERT INTO inventory_items (id, sku, name, category, unit, is_active, created_at, created_by, updated_at)
       VALUES (?, ?, ?, 'medicine', 'tablet', ?, ?, ?, ?)`,
    ).run(id, sku, name, active, TEST_NOW, UserIdFor('admin'), TEST_NOW);
  }
}

function BuildWorld(): FakeWorld {
  const drug = (itemId: string, name: string, isActive = true, isControlled = false): [string, DrugInfo] => [
    itemId,
    { itemId, name, isActive, isControlled },
  ];
  return {
    openVisits: new Set([VISIT_ID]),
    visitPatient: new Map([[VISIT_ID, PATIENT_ID]]),
    allergies: new Map([[PATIENT_ID, { allergyStatus: 'none_known', allergies: [] }]]),
    drugs: new Map([
      drug(PARACETAMOL_ID, 'SAMPLE Paracetamol'),
      drug(AMOXICILLIN_ID, 'SAMPLE Amoxicillin'),
      drug(INACTIVE_ID, 'SAMPLE Retired item', false),
      drug(CONTROLLED_ID, 'SAMPLE Controlled placeholder', true, true),
    ]),
    doctors: new Map([
      [UserIdFor('doctor'), DOCTOR_STAFF_ID],
      [UserIdFor('doctor2'), OTHER_DOCTOR_STAFF_ID],
    ]),
    catalogue: [
      { itemId: PARACETAMOL_ID, sku: 'SAMPLE-001', name: 'SAMPLE Paracetamol', unit: 'tablet', availableQuantity: 10 },
    ],
    failing: new Set(),
  };
}

function BuildExternals(world: FakeWorld): RxExternals {
  const guard = (name: string): void => {
    if (world.failing.has(name)) throw new Error(`${name} down`);
  };
  return {
    IsVisitOpen: (visitId) => (guard('visit'), world.openVisits.has(visitId)),
    GetVisitPatientId: (visitId) => (guard('visit'), world.visitPatient.get(visitId) ?? null),
    GetAllergies: (patientId) => (guard('patient'), world.allergies.get(patientId) ?? null),
    SearchCatalogue: (query) => (
      guard('inventory'),
      world.catalogue.filter((hit) => hit.name.toLowerCase().includes(query.toLowerCase()))
    ),
    FindDrug: (itemId) => (guard('inventory'), world.drugs.get(itemId) ?? null),
    FindDoctorStaffId: (userId) => (guard('staff'), world.doctors.get(userId) ?? null),
    GetDoctorName: (staffId) => (guard('staff'), `Dr ${staffId.slice(0, 4)}`),
    GetPatientDisplayName: (patientId) => (guard('patient'), `Patient ${patientId.slice(0, 4)}`),
  };
}

function BuildSettingsPort(settings: Map<string, string | number>): ModuleContext['ports']['settings'] {
  return {
    GetSetting: (key: string) => settings.get(key) ?? null,
    GetSettingOr: <T extends string | number | boolean>(key: string, fallback: T): T => {
      const value = settings.get(key);
      return value !== undefined && typeof value === typeof fallback ? (value as T) : fallback;
    },
    GetModuleState: () => 'enabled' as const,
  };
}

export function BuildApp(module: ClinicModule, Session: (role: string) => SessionContext): Express {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const role = req.header('x-test-role');
    req.requestId = 'req-test';
    req.sourceIp = '127.0.0.1';
    if (role) req.session = Session(role);
    next();
  });
  app.use('/api/v1', module.router as express.Router);
  app.use(ErrorHandler());
  return app;
}

/** Real in-memory SQLite with the real migrations and crypto; fake audit/settings ports and fake PAT/VIS/INV/AUT. */
export function CreateRxHarness(): RxHarness {
  const db = OpenDatabase(':memory:');
  if (!RunMigrations(db, resolve(process.cwd(), 'database', 'migrations')).coreOk) throw new Error('test migrations failed');
  InsertFixtures(db);

  const keys = DeriveKeys(Buffer.alloc(32, 7));
  const cipher = new FieldCipher(keys.phiKey, keys.keyId);
  const clock = CreateFixedClock(TEST_NOW);
  const audits: RecordedAudit[] = [];
  const published: RxHarness['published'] = [];
  const settings = new Map<string, string | number>();
  const world = BuildWorld();
  const audit = {
    Record: (event: AuditEventInput, auditDb?: Db) => {
      audits.push({ event, inTransaction: auditDb?.inTransaction === true });
    },
  };
  const access = CreateAccessControl(() => audit);

  const ctx = {
    code: 'RX',
    config: LoadConfig({ appRoot: process.cwd(), env: { NODE_ENV: 'test' }, skipEnvFile: true }),
    db,
    logger: GetLogger('rx-test'),
    ports: {
      audit,
      settings: BuildSettingsPort(settings),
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
    WithTransaction: <T>(work: (handle: Db) => T): T => WithTransaction(db, work),
    Publish: <K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]): void => {
      published.push({ name, payload });
    },
  } as unknown as ModuleContext;

  const module = CreateModule(ctx, BuildExternals(world));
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
  const app = BuildApp(module, Session);
  return { db, ctx, module, app, audits, published, settings, cipher, clock, world, Session };
}

export interface Caller {
  get(path: string): request.Test;
  post(path: string): request.Test;
  put(path: string): request.Test;
  patch(path: string): request.Test;
}

/** supertest wrapper that signs the request in as the given role (see ROLE_PERMISSIONS). */
export function As(harness: RxHarness, role: string): Caller {
  const base = request(harness.app);
  const sign = (test: request.Test): request.Test => test.set('x-test-role', role);
  return {
    get: (path) => sign(base.get(`/api/v1${path}`)),
    post: (path) => sign(base.post(`/api/v1${path}`)),
    put: (path) => sign(base.put(`/api/v1${path}`)),
    patch: (path) => sign(base.patch(`/api/v1${path}`)),
  };
}

export function Line(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    itemId: PARACETAMOL_ID,
    drugName: 'ignored: the catalogue name is used',
    dose: '1 tablet',
    frequency: 'Placeholder frequency',
    durationDays: 5,
    quantity: 10,
    ...overrides,
  };
}

export async function CreateDraft(
  harness: RxHarness,
  body: Record<string, unknown> = {},
): Promise<{ id: string; lineIds: string[] }> {
  const response = await As(harness, 'doctor')
    .post('/prescriptions')
    .send({ visitId: VISIT_ID, lines: [Line()], ...body });
  if (response.status !== 201) throw new Error(`create failed: ${response.status} ${JSON.stringify(response.body)}`);
  const data = response.body.data as { id: string; lines: Array<{ id: string }> };
  return { id: data.id, lineIds: data.lines.map((line) => line.id) };
}

export async function CreateIssued(
  harness: RxHarness,
  body: Record<string, unknown> = {},
): Promise<{ id: string; lineIds: string[] }> {
  const draft = await CreateDraft(harness, body);
  const response = await As(harness, 'doctor').post(`/prescriptions/${draft.id}/issue`).send({});
  if (response.status !== 200) throw new Error(`issue failed: ${response.status} ${JSON.stringify(response.body)}`);
  return draft;
}

export function ActionsOf(harness: RxHarness): string[] {
  return harness.audits.map((entry) => entry.event.action);
}
