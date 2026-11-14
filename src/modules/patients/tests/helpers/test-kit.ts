import express, { type Express } from 'express';
import { resolve } from 'node:path';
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
import { CreateModule } from '../..';

ConfigureLogging({ level: 'error', toConsole: false });
CaptureLogs([]);

export const TEST_NOW = '2026-11-14T10:00:00.000Z';

export interface RecordedAudit {
  event: AuditEventInput;
  /** True when Record was called inside an open transaction on the module's connection. */
  inTransaction: boolean;
}

export const ROLE_PERMISSIONS: Record<string, string[]> = Object.fromEntries([
  ['admin', ['patients.read', 'patients.deactivate']],
  ['doctor', ['patients.read', 'patients.read_full', 'allergies.read', 'allergies.manage']],
  ['nurse', ['patients.read', 'patients.read_full', 'patients.update', 'allergies.read', 'allergies.manage']],
  [
    'receptionist',
    ['patients.read', 'patients.read_full', 'patients.create', 'patients.update', 'consents.manage'],
  ],
  ['billing_clerk', ['patients.read']],
  ['pharmacist', ['patients.read', 'allergies.read']],
  ['nobody', []],
]);

export function UserIdFor(role: string): string {
  return `user-${role}`;
}

export interface TestKit {
  db: Db;
  ctx: ModuleContext;
  module: ClinicModule;
  app: Express;
  audits: RecordedAudit[];
  published: Array<{ name: ClinicEventName; payload: unknown }>;
  settings: Map<string, string>;
  cipher: FieldCipher;
  blind: BlindIndex;
  clock: ReturnType<typeof CreateFixedClock>;
  Session(role: string): SessionContext;
}

function SeedRolesAndUsers(db: Db): void {
  for (const role of Object.keys(ROLE_PERMISSIONS)) {
    db.prepare('INSERT INTO roles (id, name, description) VALUES (?, ?, ?)').run(role, role, 'test role');
    db.prepare(
      `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'x', ?, ?, ?)`,
    ).run(UserIdFor(role), `${role}-user`, `Test ${role}`, role, TEST_NOW, TEST_NOW, TEST_NOW);
  }
}

/** Real in-memory SQLite with the real migrations, real crypto, fake audit/settings ports and a mini Express app. */
export function CreateTestKit(): TestKit {
  const db = OpenDatabase(':memory:');
  const report = RunMigrations(db, resolve(process.cwd(), 'database', 'migrations'));
  if (!report.coreOk) throw new Error('test migrations failed');
  SeedRolesAndUsers(db);

  const keys = DeriveKeys(Buffer.alloc(32, 7));
  const cipher = new FieldCipher(keys.phiKey, keys.keyId);
  const blind = new BlindIndex(keys.blindIndexKey);
  const clock = CreateFixedClock(TEST_NOW);
  const audits: RecordedAudit[] = [];
  const published: TestKit['published'] = [];
  const settings = new Map<string, string>();
  const bus = new EventBus();
  const audit = {
    Record: (event: AuditEventInput, auditDb?: Db) => {
      audits.push({ event, inTransaction: auditDb?.inTransaction === true });
    },
  };
  const access = CreateAccessControl(() => audit);

  const ctx = {
    code: 'PAT',
    config: LoadConfig({ appRoot: process.cwd(), env: { NODE_ENV: 'test' }, skipEnvFile: true }),
    db,
    logger: GetLogger('pat-test'),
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
    crypto: { cipher, blindIndex: blind, passwordHasher: {}, keys },
    reports: { Register: () => undefined, List: () => [], Find: () => undefined },
    WithTransaction: <T>(work: (handle: Db) => T): T => WithTransaction(db, work),
    Publish: <K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]): void => {
      published.push({ name, payload });
      bus.Publish(name, payload);
    },
  } as unknown as ModuleContext;

  const module = CreateModule(ctx);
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
  app.use('/api/v1', module.router as express.Router);
  app.use(ErrorHandler());

  return { db, ctx, module, app, audits, published, settings, cipher, blind, clock, Session };
}

/** A valid registration body; override fields per test. */
export function ValidPatient(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    firstName: 'Amelia',
    lastName: 'Anderson',
    birthDate: '1990-05-17',
    sex: 'F',
    phone: '(202) 555-0142',
    email: 'amelia.anderson@example.com',
    address: '1 Example Street',
    city: 'Exampleville',
    state: 'ca',
    postalCode: '90210',
    emergencyContact: { name: 'Pat Anderson', phone: '202-555-0143' },
    bloodGroup: 'O+',
    notes: 'synthetic note',
    ...overrides,
  };
}
