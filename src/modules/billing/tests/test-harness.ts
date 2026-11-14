import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import express, { type Express } from 'express';
import request from 'supertest';
import { CreateFixedClock, type AuditEventInput, type SessionContext } from '../../../shared/contracts';
import { OpenDatabase, WithTransaction, type Db } from '../../../shared/db';
import type { ClinicEventMap, ClinicEventName } from '../../../shared/events';
import { CreateAccessControl, ErrorHandler, SendOk, Validate } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import { CreateModule } from '..';
import { SimulatedCardTerminal } from '../service/simulated-card-terminal';
import type { BillingExternalPorts, VisitBillingSummary } from '../types/ports';

export const PATIENT_ID = '30000000-0000-4000-8000-000000000001';
export const VISIT_ID = '40000000-0000-4000-8000-000000000001';
export const OPEN_VISIT_ID = '40000000-0000-4000-8000-000000000002';
export const UNKNOWN_ID = '99999999-0000-4000-8000-000000000999';
export const SYSTEM_USER_ID = 'user-system';

export const PERMISSIONS: Record<string, string[]> = {
  clerk: ['billing.read', 'invoices.create', 'invoices.issue', 'invoices.void', 'payments.record', 'refunds.request', 'billing.print'],
  admin: ['billing.read', 'catalogue.manage', 'invoices.void', 'refunds.approve', 'billing.print'],
  both: ['refunds.request', 'refunds.approve', 'billing.read'],
  nurse: [],
};

export interface PublishedEvent {
  name: ClinicEventName;
  payload: ClinicEventMap[ClinicEventName];
}

export interface Harness {
  db: Db;
  app: Express;
  ctx: ModuleContext;
  module: ReturnType<typeof CreateModule>;
  audit: AuditEventInput[];
  events: PublishedEvent[];
  settings: Map<string, number | string>;
  visits: Map<string, VisitBillingSummary>;
  patients: Set<string>;
  clock: ReturnType<typeof CreateFixedClock>;
  failVisits: { value: boolean };
  systemUser: { value: string | null };
}

/** Builds BIL on an in-memory database: the real BIL migration (stub users/patients/visits tables), fake ports. */
export function CreateHarness(): Harness {
  const db = OpenDatabase(':memory:');
  db.exec(`CREATE TABLE users (id TEXT PRIMARY KEY);
           CREATE TABLE patients (id TEXT PRIMARY KEY);
           CREATE TABLE visits (id TEXT PRIMARY KEY);
           CREATE TABLE counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
           CREATE TABLE fake_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, outcome TEXT NOT NULL);`);
  db.exec(readFileSync(resolve(process.cwd(), 'database', 'migrations', 'BIL', '001-init.sql'), 'utf8'));
  for (const id of [...Object.keys(PERMISSIONS).map((role) => `user-${role}`), SYSTEM_USER_ID, 'user-clerk2']) {
    db.prepare('INSERT INTO users (id) VALUES (?)').run(id);
  }
  db.prepare('INSERT INTO patients (id) VALUES (?)').run(PATIENT_ID);
  db.prepare('INSERT INTO visits (id) VALUES (?)').run(VISIT_ID);
  db.prepare('INSERT INTO visits (id) VALUES (?)').run(OPEN_VISIT_ID);

  const audit: AuditEventInput[] = [];
  const events: PublishedEvent[] = [];
  const settings = new Map<string, number | string>();
  const visits = new Map<string, VisitBillingSummary>([
    [VISIT_ID, { visitId: VISIT_ID, patientId: PATIENT_ID, status: 'completed' }],
    [OPEN_VISIT_ID, { visitId: OPEN_VISIT_ID, patientId: PATIENT_ID, status: 'open' }],
  ]);
  const patients = new Set([PATIENT_ID]);
  const failVisits = { value: false };
  const systemUser = { value: SYSTEM_USER_ID as string | null };
  let idCounter = 0;

  const auditPort = {
    Record(event: AuditEventInput, handle?: Db): void {
      audit.push(event);
      (handle ?? db).prepare('INSERT INTO fake_audit (action, outcome) VALUES (?, ?)').run(event.action, event.outcome);
    },
  };
  const access = CreateAccessControl(() => auditPort);
  const clock = CreateFixedClock('2026-11-14T09:00:00.000Z');

  const ports: BillingExternalPorts = {
    visits: {
      GetVisitSummaryForBilling: (visitId) => {
        if (failVisits.value) throw new Error('VIS down');
        return visits.get(visitId) ?? null;
      },
    },
    patients: {
      PatientExists: (patientId) => patients.has(patientId),
      GetPatientDisplayName: (patientId) => (patients.has(patientId) ? 'Sample, Pat' : null),
    },
    systemActor: { GetSystemUserId: () => systemUser.value },
    terminal: new SimulatedCardTerminal(),
  };

  const ctx = {
    code: 'BIL',
    db,
    logger: { Debug: () => undefined, Info: () => undefined, Warn: () => undefined, Error: () => undefined },
    clock,
    ids: { NewId: () => `00000000-0000-4000-8000-${String(++idCounter).padStart(12, '0')}` },
    ports: {
      audit: auditPort,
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
    http: {
      CreateRouter: () => express.Router(),
      Authorize: access.Authorize,
      RequireSession: access.RequireSession,
      Validate,
      SendOk,
    },
    WithTransaction: <T>(work: (handle: Db) => T): T => WithTransaction(db, work),
    Publish: <K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]) => void events.push({ name, payload }),
  } as unknown as ModuleContext;

  const module = CreateModule(ctx, ports);
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const role = req.header('x-test-role');
    if (role) {
      const session: SessionContext = {
        sessionId: 's1',
        userId: req.header('x-test-user') ?? `user-${role}`,
        username: role,
        displayName: role,
        roleId: role,
        permissions: PERMISSIONS[role] ?? [],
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
  return { db, app, ctx, module, audit, events, settings, visits, patients, clock, failVisits, systemUser };
}

export function Call(harness: Harness, role: string, method: 'get' | 'post' | 'patch', path: string, body?: object, headers: Record<string, string> = {}) {
  const test = request(harness.app)[method](`/api/v1${path}`).set('x-test-role', role);
  for (const [name, value] of Object.entries(headers)) test.set(name, value);
  return body ? test.send(body) : test;
}

let serviceCounter = 0;

/** Inserts a catalogue service directly and returns its id. */
export function AddService(harness: Harness, priceCents: number, taxApplicable = false, isActive = true): string {
  serviceCounter += 1;
  const id = `50000000-0000-4000-8000-${String(serviceCounter).padStart(12, '0')}`;
  harness.db
    .prepare(
      `INSERT INTO services (id, code, name, price_cents, tax_applicable, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'now', 'now')`,
    )
    .run(id, `T-${serviceCounter}`, `Test service ${serviceCounter}`, priceCents, taxApplicable ? 1 : 0, isActive ? 1 : 0);
  return id;
}

/** Creates a draft invoice through the API (clerk) with one line per [price, quantity] pair. */
export async function CreateDraft(harness: Harness, lines: Array<[number, number]>, taxApplicable = false): Promise<string> {
  const lineBody = lines.map(([price, quantity]) => ({ serviceId: AddService(harness, price, taxApplicable), quantity }));
  const response = await Call(harness, 'clerk', 'post', '/invoices', { patientId: PATIENT_ID, lines: lineBody });
  if (response.status !== 201) throw new Error(`draft failed: ${JSON.stringify(response.body)}`);
  return response.body.data.id as string;
}

/** Creates and issues an invoice of the given single-line price. */
export async function CreateIssued(harness: Harness, priceCents: number): Promise<string> {
  const id = await CreateDraft(harness, [[priceCents, 1]]);
  const response = await Call(harness, 'clerk', 'post', `/invoices/${id}/issue`);
  if (response.status !== 200) throw new Error(`issue failed: ${JSON.stringify(response.body)}`);
  return id;
}

export function Rows(harness: Harness, table: string): number {
  if (!/^[a-z_]+$/.test(table)) throw new Error('bad table');
  return (harness.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}
