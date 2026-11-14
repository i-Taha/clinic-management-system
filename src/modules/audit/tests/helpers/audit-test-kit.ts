import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import express, { type Express } from 'express';
import request from 'supertest';
import type { SessionContext } from '../../../../shared/contracts';
import { CreateFixedClock } from '../../../../shared/contracts';
import { DeriveKeys } from '../../../../shared/crypto';
import { OpenDatabase, WithTransaction, type Db } from '../../../../shared/db';
import { EventBus, type ClinicEventMap, type ClinicEventName } from '../../../../shared/events';
import {
  CreateAccessControl,
  ErrorHandler,
  HashCsrfToken,
  RequestIdMiddleware,
  SendOk,
  Validate,
} from '../../../../shared/http';
import { GetLogger } from '../../../../shared/logger';
import type { ClinicModule, ModuleContext } from '../../../../shared/module-api';
import { CreateModule } from '../../index';

/**
 * Reusable audit test kit (module tests only): in-memory DB with the real AUD migration, fixed keys, a module
 * context with fake ports, a tiny Express app with a fake session, and a tamper hook that bypasses the triggers.
 */
export const TEST_MASTER_KEY = Buffer.alloc(32, 7);
export const ADMIN_PERMISSIONS = ['audit.read', 'audit.verify', 'audit.export'];

const MIGRATION_PATH = join(process.cwd(), 'database', 'migrations', 'AUD', '001-init.sql');

export function CreateAuditDb(): Db {
  const db = OpenDatabase(':memory:');
  db.exec(readFileSync(MIGRATION_PATH, 'utf8'));
  return db;
}

export interface PublishedEvent {
  name: string;
  payload: unknown;
}

export interface AuditHarness {
  db: Db;
  module: ClinicModule;
  ctx: ModuleContext;
  published: PublishedEvent[];
  clock: ReturnType<typeof CreateFixedClock>;
  /** Appends an audit row through the provided port (one per call, 1 s apart). */
  Seed(count: number): void;
}

export function CreateSession(
  permissions: string[],
  overrides: Partial<SessionContext> = {},
): SessionContext {
  return {
    sessionId: 's1',
    userId: 'user-admin',
    username: 'admin.demo',
    displayName: 'Admin Demo',
    roleId: 'admin',
    permissions,
    csrfTokenHash: HashCsrfToken('csrf'),
    mustChangePassword: false,
    idleTimeoutSeconds: 900,
    ...overrides,
  };
}

export function CreateHarness(db: Db = CreateAuditDb()): AuditHarness {
  const published: PublishedEvent[] = [];
  const clock = CreateFixedClock('2026-11-14T08:00:00.000Z');
  let counter = 0;
  const holder: { module?: ClinicModule } = {};
  const ctx = {
    code: 'AUD',
    db,
    logger: GetLogger('audit-test'),
    events: new EventBus(),
    clock,
    ids: { NewId: () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}` },
    crypto: { keys: DeriveKeys(TEST_MASTER_KEY) },
    WithTransaction: <T>(work: (tx: Db) => T): T => WithTransaction(db, work),
    Publish: <K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]): void => {
      published.push({ name, payload });
    },
    http: {
      CreateRouter: () => express.Router(),
      Validate,
      SendOk,
      ...CreateAccessControl(() => ({
        Record: (event, handle) => holder.module?.provides?.audit?.Record(event, handle),
      })),
    },
  } as unknown as ModuleContext;
  const module = CreateModule(ctx);
  holder.module = module;
  const harness: AuditHarness = {
    db,
    module,
    ctx,
    published,
    clock,
    Seed: (count) => {
      for (let index = 0; index < count; index += 1) {
        clock.Advance(1000);
        module.provides?.audit?.Record({
          action: index % 2 === 0 ? 'patient.read' : 'patient.update',
          entityType: 'patient',
          entityId: `patient-${index}`,
          outcome: 'success',
          summary: 'fields: phone',
          userId: index % 3 === 0 ? 'user-a' : 'user-b',
        });
      }
    },
  };
  return harness;
}

/** Express app mounting the module router under /api/v1 with a fixed session (null = unauthenticated). */
export function BuildAuditApp(harness: AuditHarness, session: SessionContext | null): Express {
  const app = express();
  app.use(RequestIdMiddleware());
  app.use((req, _res, next) => {
    req.sourceIp = '127.0.0.1';
    if (session) req.session = session;
    next();
  });
  app.use('/api/v1', harness.module.router as express.Router);
  app.use(ErrorHandler());
  return app;
}

export function Get(app: Express, path: string): request.Test {
  return request(app).get(`/api/v1${path}`);
}

const NO_UPDATE_TRIGGER = `CREATE TRIGGER trg_audit_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;`;
const NO_DELETE_TRIGGER = `CREATE TRIGGER trg_audit_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;`;

/**
 * Tamper hook: drops the append-only triggers, runs `mutate`, restores the triggers. Test DBs only.
 * Simulates someone editing the SQLite file directly.
 */
export function TamperWithTriggersOff(db: Db, mutate: (db: Db) => void): void {
  db.exec('DROP TRIGGER trg_audit_no_update; DROP TRIGGER trg_audit_no_delete;');
  try {
    mutate(db);
  } finally {
    db.exec(`${NO_UPDATE_TRIGGER}\n${NO_DELETE_TRIGGER}`);
  }
}

export function TamperColumn(
  db: Db,
  seq: number,
  column: 'summary' | 'action' | 'user_id',
  value: string,
): void {
  TamperWithTriggersOff(db, (handle) => {
    handle.prepare(`UPDATE audit_log SET ${column} = ? WHERE seq = ?`).run(value, seq);
  });
}
