import express, { Router, type Express } from 'express';
import request from 'supertest';
import { autSeedStep } from '../../../../../database/seeds/steps/aut-seed';
import {
  CreateSyntheticGenerator,
  DEFAULT_SYNTHETIC_CONFIG,
} from '../../../../../database/seeds/synthetic-data';
import type { SeedContext } from '../../../../../database/seeds/seed-types';
import { LoadConfig, type AppConfig } from '../../../../shared/config';
import {
  CreateFixedClock,
  uuidGenerator,
  type AuditEventInput,
  type SettingValue,
} from '../../../../shared/contracts';
import { BlindIndex, DeriveKeys, FieldCipher, PasswordHasher } from '../../../../shared/crypto';
import { OpenDatabase, RunMigrations, WithTransaction, type Db } from '../../../../shared/db';
import { EventBus, type ClinicEventName } from '../../../../shared/events';
import {
  AllowedOrigins,
  CreateAccessControl,
  CsrfProtection,
  ErrorHandler,
  RequestIdMiddleware,
  SendOk,
  SessionAuth,
  Validate,
} from '../../../../shared/http';
import { ConfigureLogging, GetLogger } from '../../../../shared/logger';
import type { ClinicModule, ClinicPorts, ModuleContext } from '../../../../shared/module-api';
import { CreateModule } from '../..';

ConfigureLogging({ level: 'error', toConsole: false });

export const TEST_PORT = 4173;
export const START_TIME = '2026-11-14T09:00:00.000Z';

export interface RecordedAudit {
  event: AuditEventInput;
  hasDb: boolean;
}

export interface KitOptions {
  config?: Partial<AppConfig>;
  seed?: boolean;
  settings?: Record<string, SettingValue>;
  /** Hasher strength used by the module (seed uses the config value): lets tests exercise rehash-on-login. */
  moduleIterations?: number;
}

export interface AuthKit {
  app: Express;
  db: Db;
  config: AppConfig;
  module: ClinicModule;
  clock: ReturnType<typeof CreateFixedClock>;
  audit: RecordedAudit[];
  published: Array<{ name: ClinicEventName; payload: unknown }>;
  settings: Map<string, SettingValue>;
  hasher: PasswordHasher;
  ctx: ModuleContext;
  /** Makes the next audit Record call for `action` throw (rollback test). */
  FailAuditFor(action: string | null): void;
  Actions(): string[];
}

export interface LoggedIn {
  cookie: string;
  csrf: string;
  userId: string;
}

export function CreateKitConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return LoadConfig({
    appRoot: process.cwd(),
    env: { NODE_ENV: 'test' },
    skipEnvFile: true,
    overrides: { dbPath: ':memory:', port: TEST_PORT, uiDir: process.cwd(), ...overrides },
  });
}

function CreatePorts(
  audit: RecordedAudit[],
  settings: Map<string, SettingValue>,
  state: { failAction: string | null },
): ClinicPorts {
  return {
    audit: {
      Record: (event, db) => {
        if (state.failAction === event.action) throw new Error('audit unavailable');
        audit.push({ event, hasDb: db !== undefined });
      },
    },
    settings: {
      GetSetting: (key) => settings.get(key) ?? null,
      GetSettingOr: <T extends string | number | boolean>(key: string, fallback: T): T =>
        (settings.has(key) ? settings.get(key) : fallback) as T,
      GetModuleState: () => 'enabled',
    },
    session: { ResolveSession: () => ({ kind: 'none' }) },
    prescriptionReader: { GetPrescriptionLineForDispense: () => null, ListIssuedLinesForDispense: () => [] },
    prescriptionDispenseCallback: { ApplyDispensedQuantity: () => undefined },
  };
}

function BuildApp(module: ClinicModule, config: AppConfig): Express {
  const app = express();
  app.use(RequestIdMiddleware());
  app.use(express.json({ limit: '1mb' }));
  const api = Router();
  const publicPaths = ['/auth/login'];
  api.use(
    SessionAuth(() => module.provides?.session ?? { ResolveSession: () => ({ kind: 'none' }) }, {
      publicPaths,
    }),
  );
  api.use(
    CsrfProtection({ GetAllowedOrigins: () => AllowedOrigins(config.port), tokenExemptPaths: publicPaths }),
  );
  if (module.router) api.use(module.router);
  app.use('/api/v1', api);
  app.use(ErrorHandler());
  return app;
}

/** Builds the AUT module on an in-memory migrated database with fake ports (audit/settings) and real services. */
export async function CreateAuthKit(options: KitOptions = {}): Promise<AuthKit> {
  const config = CreateKitConfig(options.config);
  const db = OpenDatabase(':memory:');
  RunMigrations(db, config.migrationsDir);
  const keys = DeriveKeys(Buffer.alloc(32, 9));
  const hasher = new PasswordHasher({
    iterations: config.pbkdf2Iterations,
    minIterations: 600_000,
    allowLowIterations: true,
  });
  const clock = CreateFixedClock(START_TIME);
  const audit: RecordedAudit[] = [];
  const settings = new Map<string, SettingValue>(Object.entries(options.settings ?? {}));
  const published: AuthKit['published'] = [];
  const events = new EventBus();
  const state = { failAction: null as string | null };
  const ports = CreatePorts(audit, settings, state);
  const access = CreateAccessControl(() => ports.audit);
  const ctx: ModuleContext = {
    code: 'AUT',
    config,
    db,
    logger: GetLogger('AUT'),
    events,
    ports,
    clock,
    ids: uuidGenerator,
    http: { CreateRouter: () => Router(), ...access, Validate, SendOk },
    crypto: {
      cipher: new FieldCipher(keys.phiKey, keys.keyId),
      blindIndex: new BlindIndex(keys.blindIndexKey),
      passwordHasher: hasher,
      keys,
    },
    reports: { Register: () => undefined, List: () => [], Find: () => undefined },
    WithTransaction: <T>(work: (handle: Db) => T): T => WithTransaction(db, work),
    Publish: (name, payload) => {
      published.push({ name, payload });
      events.Publish(name, payload);
    },
  };
  if (options.seed !== false) await RunSeed(ctx, config, db);
  if (options.moduleIterations) {
    ctx.crypto = {
      ...ctx.crypto,
      passwordHasher: new PasswordHasher({
        iterations: options.moduleIterations,
        minIterations: 600_000,
        allowLowIterations: true,
      }),
    };
  }
  const module = CreateModule(ctx);
  for (const subscription of module.subscriptions ?? []) {
    events.Subscribe(subscription.event, 'AUT', subscription.handler as never);
  }
  return {
    app: BuildApp(module, config),
    db,
    config,
    module,
    clock,
    audit,
    published,
    settings,
    hasher,
    ctx,
    FailAuditFor: (action) => {
      state.failAction = action;
    },
    Actions: () => audit.map((entry) => entry.event.action),
  };
}

async function RunSeed(ctx: ModuleContext, config: AppConfig, db: Db): Promise<void> {
  const seedContext: SeedContext = {
    config,
    db,
    logger: ctx.logger,
    clock: ctx.clock,
    ids: ctx.ids,
    cipher: ctx.crypto.cipher,
    blindIndex: ctx.crypto.blindIndex,
    passwordHasher: ctx.crypto.passwordHasher,
    synthetic: CreateSyntheticGenerator(DEFAULT_SYNTHETIC_CONFIG.seed),
    syntheticConfig: DEFAULT_SYNTHETIC_CONFIG,
  };
  await autSeedStep.Run(seedContext);
}

export const DEMO_PASSWORDS: Record<string, string> = {
  admin: 'Admin@123456',
  doctor1: 'Doctor@123456',
  nurse1: 'Nurse@123456',
  reception1: 'Reception@123456',
  billing1: 'Billing@123456',
  pharmacist1: 'Pharmacy@123456',
};

export function Http(kit: AuthKit): ReturnType<typeof request> {
  return request(kit.app);
}

export async function LoginAs(kit: AuthKit, username: string, password?: string): Promise<LoggedIn> {
  const response = await request(kit.app)
    .post('/api/v1/auth/login')
    .send({ username, password: password ?? DEMO_PASSWORDS[username] });
  if (response.status !== 200) throw new Error(`login failed for ${username}: ${response.status}`);
  const setCookie = response.headers['set-cookie'] as unknown as string[];
  return {
    cookie: (setCookie[0] ?? '').split(';')[0] ?? '',
    csrf: response.body.data.csrfToken as string,
    userId: response.body.data.user.id as string,
  };
}

export function Authed(kit: AuthKit, session: LoggedIn) {
  const base = request(kit.app);
  const apply = (test: request.Test): request.Test =>
    test.set('Cookie', session.cookie).set('X-CSRF-Token', session.csrf);
  return {
    get: (path: string) => apply(base.get(`/api/v1${path}`)),
    post: (path: string) => apply(base.post(`/api/v1${path}`)),
    patch: (path: string) => apply(base.patch(`/api/v1${path}`)),
  };
}

export function InsertTestPatient(db: Db, id: string, userId: string): void {
  db.prepare(
    `INSERT INTO patients (id, mrn, first_name_enc, last_name_enc, birth_date_enc, sex, first_name_bidx,
       last_name_bidx, last_name_prefix_bidx, birth_date_bidx, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, 'x', 'x', 'x', 'U', 'x', 'x', 'x', 'x', ?, ?, ?, ?)`,
  ).run(id, `MRN-${id}`, START_TIME, userId, START_TIME, userId);
}

export interface UserRow {
  id: string;
  failedAttempts: number;
  passwordHash: string;
  lockedUntil: string | null;
  mustChangePassword: number;
  isActive: number;
}

export function FindUser(db: Db, username: string): UserRow {
  return db
    .prepare(
      `SELECT id, failed_attempts AS failedAttempts, password_hash AS passwordHash, locked_until AS lockedUntil,
              must_change_password AS mustChangePassword, is_active AS isActive FROM users WHERE username = ?`,
    )
    .get(username) as UserRow;
}
