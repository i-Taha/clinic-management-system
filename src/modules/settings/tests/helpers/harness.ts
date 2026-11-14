import express, { type Express } from 'express';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import request from 'supertest';
import { LoadConfig, type AppConfig } from '../../../../shared/config';
import {
  CreateFixedClock,
  uuidGenerator,
  type AuditEventInput,
  type AuditPort,
  type ReportQueryPort,
  type SettingsReaderPort,
  type SessionContext,
} from '../../../../shared/contracts';
import { BlindIndex, DeriveKeys, FieldCipher, PasswordHasher } from '../../../../shared/crypto';
import { OpenDatabase, RunMigrations, WithTransaction, type Db } from '../../../../shared/db';
import { EventBus, type ClinicEventMap, type ClinicEventName } from '../../../../shared/events';
import { CreateAccessControl, ErrorHandler, HashCsrfToken, SendOk, Validate } from '../../../../shared/http';
import { ConfigureLogging } from '../../../../shared/logger';
import type { ClinicModule, ModuleContext } from '../../../../shared/module-api';
import { CreateModule } from '../../index';

ConfigureLogging({ level: 'error', toConsole: false });

export const ADMIN_ID = 'user-admin-0001';
export const ALL_PERMISSIONS = ['settings.manage', 'modules.manage', 'backup.manage'];
export const PASSPHRASE = 'correct horse battery staple';
export const MASTER_KEY_BYTES = Buffer.alloc(32, 9);

export interface PublishedEvent {
  name: ClinicEventName;
  payload: unknown;
}

export interface Harness {
  ctx: ModuleContext;
  module: ClinicModule;
  settingsPort: SettingsReaderPort;
  app: Express;
  db: Db;
  dir: string;
  dbPath: string;
  keysDir: string;
  backupDir: string;
  audit: AuditEventInput[];
  published: PublishedEvent[];
  SetPermissions(permissions: string[] | null): void;
  Agent(): {
    get: (p: string) => request.Test;
    put: (p: string) => request.Test;
    post: (p: string) => request.Test;
  };
  Cleanup(): void;
}

export interface HarnessOptions {
  /** Audit port override (for example one that throws, to test transactional audit). */
  audit?: AuditPort;
  configOverrides?: Partial<AppConfig>;
  /** Read-only queries other modules would register in `ctx.reports` (for example the retention data source). */
  reportQueries?: ReportQueryPort[];
}

function MakeSession(permissions: string[]): SessionContext {
  return {
    sessionId: 's1',
    userId: ADMIN_ID,
    username: 'admin.demo',
    displayName: 'Demo Admin',
    roleId: 'admin',
    permissions,
    csrfTokenHash: HashCsrfToken('csrf'),
    mustChangePassword: false,
    idleTimeoutSeconds: 900,
  };
}

function SeedAdminUser(db: Db): void {
  db.prepare("INSERT INTO roles (id, name, description) VALUES ('admin', 'Admin', 'Administrator')").run();
  db.prepare(
    `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
     VALUES (?, 'admin.demo', 'Demo Admin', 'admin', 'x', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`,
  ).run(ADMIN_ID);
}

function BuildContext(
  db: Db,
  config: AppConfig,
  options: HarnessOptions,
): { ctx: ModuleContext; audit: AuditEventInput[]; published: PublishedEvent[] } {
  const audit: AuditEventInput[] = [];
  const auditPort: AuditPort = options.audit ?? { Record: (event) => void audit.push(event) };
  const published: PublishedEvent[] = [];
  const keys = DeriveKeys(MASTER_KEY_BYTES);
  const { Authorize, RequireSession } = CreateAccessControl(() => auditPort);
  const ctx: ModuleContext = {
    code: 'SET',
    config,
    db,
    logger: { Info: () => undefined, Warn: () => undefined, Error: () => undefined, Debug: () => undefined },
    events: new EventBus(),
    ports: {
      audit: auditPort,
      settings: {
        GetSetting: () => null,
        GetSettingOr: (_k, fallback) => fallback,
        GetModuleState: () => 'enabled',
      },
      session: { ResolveSession: () => ({ kind: 'none' }) },
      prescriptionReader: { GetPrescriptionLineForDispense: () => null, ListIssuedLinesForDispense: () => [] },
      prescriptionDispenseCallback: { ApplyDispensedQuantity: () => undefined },
    },
    clock: CreateFixedClock('2026-11-14T10:00:00.000Z'),
    ids: uuidGenerator,
    http: { CreateRouter: () => express.Router(), Authorize, RequireSession, Validate, SendOk },
    crypto: {
      cipher: new FieldCipher(keys.phiKey, keys.keyId),
      blindIndex: new BlindIndex(keys.blindIndexKey),
      passwordHasher: new PasswordHasher({ iterations: 1000, minIterations: 1000, allowLowIterations: true }),
      keys,
    },
    reports: {
      Register: () => undefined,
      List: () => options.reportQueries ?? [],
      Find: (name) => options.reportQueries?.find((query) => query.name === name),
    },
    WithTransaction: <T>(work: (handle: Db) => T): T => WithTransaction(db, work),
    Publish: <K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]) => {
      published.push({ name, payload });
    },
  };
  return { ctx, audit, published };
}

/** Real temp-file SQLite database with the kernel migrations, real crypto keys, fake audit port, module router mounted. */
function PrepareFolders(options: HarnessOptions): {
  dir: string;
  dbPath: string;
  keysDir: string;
  backupDir: string;
  config: AppConfig;
} {
  const dir = mkdtempSync(join(tmpdir(), 'cms-set-'));
  const dbPath = join(dir, 'data', 'clinic.db');
  const keysDir = join(dir, 'keys');
  const backupDir = join(dir, 'backups');
  mkdirSync(keysDir, { recursive: true });
  writeFileSync(join(keysDir, 'master.key'), MASTER_KEY_BYTES.toString('base64'), 'utf8');

  const config = LoadConfig({
    appRoot: process.cwd(),
    env: { NODE_ENV: 'test' },
    skipEnvFile: true,
    overrides: {
      dbPath,
      keysDir,
      backupDir,
      port: 4173,
      uiDir: process.cwd(),
      pbkdf2Iterations: 1000,
      appVersion: '0.1.0-test',
      ...options.configOverrides,
    },
  });
  return { dir, dbPath, keysDir, backupDir, config };
}

export function CreateHarness(options: HarnessOptions = {}): Harness {
  const { dir, dbPath, keysDir, backupDir, config } = PrepareFolders(options);
  const db = OpenDatabase(dbPath);
  RunMigrations(db, resolve(process.cwd(), 'database', 'migrations'));
  SeedAdminUser(db);

  const { ctx, audit, published } = BuildContext(db, config, options);
  const module = CreateModule(ctx);

  let permissions: string[] | null = ALL_PERMISSIONS;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.requestId = 'test-request';
    req.sourceIp = '127.0.0.1';
    if (permissions) req.session = MakeSession(permissions);
    next();
  });
  app.use('/api/v1', module.router as express.Router);
  app.use(ErrorHandler());

  return {
    ctx,
    module,
    settingsPort: module.provides?.settings as SettingsReaderPort,
    app,
    db,
    dir,
    dbPath,
    keysDir,
    backupDir,
    audit,
    published,
    SetPermissions: (next) => {
      permissions = next;
    },
    Agent: () => {
      const base = request(app);
      return {
        get: (p) => base.get(`/api/v1${p}`),
        put: (p) => base.put(`/api/v1${p}`),
        post: (p) => base.post(`/api/v1${p}`),
      };
    },
    Cleanup: () => {
      if (db.open) db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
