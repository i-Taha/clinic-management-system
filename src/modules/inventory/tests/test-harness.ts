import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import express, { type Express } from 'express';
import { CreateFixedClock, type AuditEventInput, type PrescriptionLineForDispense } from '../../../shared/contracts';
import type { SessionContext } from '../../../shared/contracts';
import { OpenDatabase, WithTransaction, type Db } from '../../../shared/db';
import type { ClinicEventMap, ClinicEventName } from '../../../shared/events';
import {
  CreateAccessControl,
  ErrorHandler,
  SendOk,
  Validate,
} from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import { CreateModule } from '..';

export const PHARMACIST_ID = 'user-pharmacist';
export const DOCTOR_ID = 'user-doctor';

const PERMISSIONS: Record<string, string[]> = {
  pharmacist: ['inventory.read', 'inventory.manage', 'inventory.dispense'],
  doctor: ['inventory.read'],
  nurse: [],
};

/** YYYY-MM-DD, `days` from today (UTC), matching the module's clock basis. */
export function DateOffset(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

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
  lines: Map<string, PrescriptionLineForDispense>;
  callbackCalls: Array<{ lineId: string; quantity: number }>;
  settings: Map<string, number>;
  failCallback: { value: boolean };
  prescriptionReaderExtra: { list: (() => PrescriptionLineForDispense[]) | null };
  warnings: string[];
}

export function Line(overrides: Partial<PrescriptionLineForDispense> & { lineId: string }): PrescriptionLineForDispense {
  return {
    prescriptionId: 'rx-1',
    patientId: 'patient-1',
    itemId: null,
    drugName: 'SAMPLE drug',
    quantity: 10,
    dispensedQuantity: 0,
    prescriptionStatus: 'issued',
    ...overrides,
  };
}

/** Builds an in-memory INV: real INV migration (with stub users / prescription_lines tables), fake ports, Express app. */
export function CreateHarness(): Harness {
  const db = OpenDatabase(':memory:');
  db.exec(`CREATE TABLE users (id TEXT PRIMARY KEY);
           CREATE TABLE prescription_lines (id TEXT PRIMARY KEY);
           CREATE TABLE fake_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL,
                                    outcome TEXT NOT NULL, entity_id TEXT, summary TEXT);`);
  db.exec(readFileSync(resolve(process.cwd(), 'database', 'migrations', 'INV', '001-init.sql'), 'utf8'));
  db.prepare('INSERT INTO users (id) VALUES (?)').run(PHARMACIST_ID);
  db.prepare('INSERT INTO users (id) VALUES (?)').run(DOCTOR_ID);

  const audit: AuditEventInput[] = [];
  const events: PublishedEvent[] = [];
  const lines = new Map<string, PrescriptionLineForDispense>();
  const callbackCalls: Array<{ lineId: string; quantity: number }> = [];
  const settings = new Map<string, number>();
  const failCallback = { value: false };
  const prescriptionReaderExtra: Harness['prescriptionReaderExtra'] = { list: null };
  const warnings: string[] = [];
  let idCounter = 0;

  const auditPort = {
    Record(event: AuditEventInput, handle?: Db): void {
      audit.push(event);
      (handle ?? db)
        .prepare('INSERT INTO fake_audit (action, outcome, entity_id, summary) VALUES (?, ?, ?, ?)')
        .run(event.action, event.outcome, event.entityId ?? null, event.summary ?? null);
    },
  };
  const access = CreateAccessControl(() => auditPort);
  const clock = CreateFixedClock(new Date().toISOString());

  const prescriptionReader = {
    GetPrescriptionLineForDispense: (lineId: string) => lines.get(lineId) ?? null,
    ListIssuedLinesForDispense: () => {
      if (!prescriptionReaderExtra.list) throw new Error('not available');
      return prescriptionReaderExtra.list();
    },
  };

  const ctx = {
    code: 'INV',
    db,
    logger: {
      Debug: () => undefined,
      Info: () => undefined,
      Warn: (message: string) => void warnings.push(message),
      Error: () => undefined,
    },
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
      prescriptionReader: prescriptionReader,
      prescriptionDispenseCallback: {
        ApplyDispensedQuantity: (lineId: string, quantity: number) => {
          if (failCallback.value) throw new Error('RX callback failed');
          callbackCalls.push({ lineId, quantity });
        },
      },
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

  const module = CreateModule(ctx);
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const role = req.header('x-test-role');
    if (role) {
      const session: SessionContext = {
        sessionId: 's1',
        userId: role === 'doctor' ? DOCTOR_ID : PHARMACIST_ID,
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

  return {
    db,
    app,
    ctx,
    module,
    audit,
    events,
    lines,
    callbackCalls,
    settings,
    failCallback,
    prescriptionReaderExtra,
    warnings,
  };
}

/** Registers a prescription line in the fake RX and in the stub table (FK target of dispensations). */
export function AddLine(harness: Harness, line: PrescriptionLineForDispense): void {
  harness.lines.set(line.lineId, line);
  harness.db.prepare('INSERT OR IGNORE INTO prescription_lines (id) VALUES (?)').run(line.lineId);
}

let itemCounter = 0;

export function InsertItem(
  harness: Harness,
  overrides: Partial<{ name: string; unit: string; reorderLevel: number; isActive: number; category: string; sku: string }> = {},
): string {
  itemCounter += 1;
  const id = `10000000-0000-4000-8000-${String(itemCounter).padStart(12, '0')}`;
  harness.db
    .prepare(
      `INSERT INTO inventory_items (id, sku, name, category, unit, reorder_level, is_controlled, is_active,
                                    created_at, created_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
    )
    .run(
      id,
      overrides.sku ?? `T-${itemCounter}`,
      overrides.name ?? `Test item ${itemCounter}`,
      overrides.category ?? 'medicine',
      overrides.unit ?? 'tablet',
      overrides.reorderLevel ?? 0,
      overrides.isActive ?? 1,
      '2026-01-01T00:00:00.000Z',
      PHARMACIST_ID,
      '2026-01-01T00:00:00.000Z',
    );
  return id;
}

let batchCounter = 0;

export function InsertBatch(
  harness: Harness,
  itemId: string,
  expiryInDays: number,
  quantity: number,
  batchNumber?: string,
): string {
  batchCounter += 1;
  const id = `20000000-0000-4000-8000-${String(batchCounter).padStart(12, '0')}`;
  harness.db
    .prepare(
      `INSERT INTO inventory_batches (id, item_id, batch_number, expiry_date, quantity_on_hand, unit_cost_cents,
                                      received_at, created_by)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
    )
    .run(
      id,
      itemId,
      batchNumber ?? `LOT-${batchCounter}`,
      DateOffset(expiryInDays),
      quantity,
      `2026-01-0${(batchCounter % 9) + 1}T00:00:00.000Z`,
      PHARMACIST_ID,
    );
  return id;
}

export function QuantityOf(harness: Harness, batchId: string): number {
  return (
    harness.db.prepare('SELECT quantity_on_hand AS n FROM inventory_batches WHERE id = ?').get(batchId) as {
      n: number;
    }
  ).n;
}

export function Count(harness: Harness, table: string): number {
  if (!/^[a-z_]+$/.test(table)) throw new Error('bad table');
  return (harness.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}

export const PHARMACIST_ACTOR = {
  userId: PHARMACIST_ID,
  username: 'pharmacist',
  roleId: 'pharmacist',
  sourceIp: '127.0.0.1',
};

/** Ledger rows with camelCase keys, oldest first. */
export function Movements(harness: Harness): Array<{
  movementType: string;
  quantityDelta: number;
  reason: string | null;
  refType: string | null;
  refId: string | null;
  performedBy: string;
}> {
  return harness.db
    .prepare(
      `SELECT movement_type AS movementType, quantity_delta AS quantityDelta, reason, ref_type AS refType,
              ref_id AS refId, performed_by AS performedBy FROM stock_movements ORDER BY rowid`,
    )
    .all() as ReturnType<typeof Movements>;
}
