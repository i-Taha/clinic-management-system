import express, { type Express } from 'express';
import {
  CreateFixedClock,
  type AuditEventInput,
  type ReportQueryPort,
  type ReportQueryRegistry,
  type SessionContext,
} from '../../../shared/contracts';
import { OpenDatabase, WithTransaction, type Db } from '../../../shared/db';
import type { ClinicEventMap, ClinicEventName } from '../../../shared/events';
import { CreateAccessControl, ErrorHandler, SendOk, Validate } from '../../../shared/http';
import type { ClinicModule, ModuleContext } from '../../../shared/module-api';
import { CreateModule } from '..';

export const NOW = '2026-11-16T10:00:00.000Z';

const VIEW = ['reports.view'];
export const ROLE_PERMISSIONS: Record<string, string[]> = Object.fromEntries([
  ['admin', [...VIEW, 'reports.export']],
  ['doctor', VIEW],
  ['nurse', []],
  ['receptionist', VIEW],
  ['billing_clerk', VIEW],
  ['pharmacist', VIEW],
]);

export type QueryFn = (params: Record<string, unknown>) => unknown;

export interface Harness {
  app: Express;
  module: ClinicModule;
  ctx: ModuleContext;
  audit: AuditEventInput[];
  clock: ReturnType<typeof CreateFixedClock>;
  settings: Map<string, number>;
  /** How many times each query ran, and the last params it received. */
  calls: Map<string, Array<Record<string, unknown>>>;
  failAudit: { value: boolean };
  /** Registers (or replaces) a fake owning-module query. */
  Register(name: string, Execute: QueryFn): void;
  Unregister(name: string): void;
  Publish<K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]): void;
}

export function UserIdFor(role: string): string {
  return `user-${role}`;
}

/** RPT has no tables: the harness gives it a registry of fake queries, fake audit/settings ports and an Express app. */
export function CreateHarness(): Harness {
  const db: Db = OpenDatabase(':memory:');
  const audit: AuditEventInput[] = [];
  const queries = new Map<string, ReportQueryPort>();
  const calls = new Map<string, Array<Record<string, unknown>>>();
  const settings = new Map<string, number>();
  const failAudit = { value: false };
  const clock = CreateFixedClock(NOW);

  const registry: ReportQueryRegistry = {
    Register: (port) => void queries.set(port.name, port),
    List: () => [...queries.values()],
    Find: (name) => queries.get(name),
  };
  const auditPort = {
    Record(event: AuditEventInput): void {
      if (failAudit.value) throw new Error('audit unavailable');
      audit.push(event);
    },
  };
  const access = CreateAccessControl(() => auditPort);
  const ctx = {
    code: 'RPT',
    db,
    logger: { Debug: () => undefined, Info: () => undefined, Warn: () => undefined, Error: () => undefined },
    clock,
    ids: { NewId: () => 'id' },
    reports: registry,
    ports: {
      audit: auditPort,
      settings: {
        GetSetting: (key: string) => settings.get(key) ?? null,
        GetSettingOr: <T extends string | number | boolean>(key: string, fallback: T): T =>
          (settings.get(key) as T | undefined) ?? fallback,
        GetModuleState: () => 'enabled' as const,
      },
      session: { ResolveSession: () => ({ kind: 'none' as const }) },
    },
    http: {
      CreateRouter: () => express.Router(),
      Authorize: access.Authorize,
      RequireSession: access.RequireSession,
      Validate,
      SendOk,
    },
    WithTransaction: <T>(work: (handle: Db) => T): T => WithTransaction(db, work),
    Publish: () => undefined,
  } as unknown as ModuleContext;

  const module = CreateModule(ctx);
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const role = req.header('x-test-role');
    if (role) {
      const session: SessionContext = {
        sessionId: 's1',
        userId: UserIdFor(role),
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

  return {
    app,
    module,
    ctx,
    audit,
    clock,
    settings,
    calls,
    failAudit,
    Register(name, Execute) {
      queries.set(name, {
        moduleCode: 'TEST',
        name,
        Execute: (params) => {
          calls.set(name, [...(calls.get(name) ?? []), params]);
          return Execute(params);
        },
      });
    },
    Unregister: (name) => void queries.delete(name),
    Publish(name, payload) {
      for (const subscription of module.subscriptions ?? []) {
        if (subscription.event === name) void (subscription.handler as (value: unknown) => void)(payload);
      }
    },
  };
}

/** Registers a realistic set of fake queries (what PAT/APT/VIS/INV/AUT/RX/BIL are expected to provide). */
export function RegisterAllQueries(harness: Harness): void {
  harness.Register('patients.registeredByDay', () => [
    { day: '2026-11-15', count: 2 },
    { day: '2026-11-16', count: 3 },
  ]);
  harness.Register('patients.totals', () => ({ total: 40, active: 38 }));
  harness.Register('appointments.countByDay', () => [
    { day: '2026-11-15', status: 'completed', count: 4 },
    { day: '2026-11-16', status: 'scheduled', count: 3 },
    { day: '2026-11-16', status: 'checked_in', count: 1 },
    { day: '2026-11-16', status: 'no_show', count: 1 },
  ]);
  harness.Register('appointments.countByStatus', () => [
    { status: 'checked_in', count: 2 },
    { status: 'in_consultation', count: 1 },
    { status: 'scheduled', count: 4 },
  ]);
  harness.Register('visits.summary', () => ({ startedInRange: 3, completedInRange: 2, openNow: 1 }));
  harness.Register('inventory.stockStatus', () => [
    { itemId: 'i1', sku: 'S1', name: 'SAMPLE Low', category: 'medicine', unit: 'tablet', reorderLevel: 10, availableQuantity: 4, onHandQuantity: 9, isLow: true },
    { itemId: 'i2', sku: 'S2', name: 'SAMPLE Ok', category: 'supply', unit: 'box', reorderLevel: 5, availableQuantity: 40, onHandQuantity: 40, isLow: false },
  ]);
  harness.Register('inventory.expiringBatches', () => [
    { itemId: 'i1', itemName: 'SAMPLE Low', batchNumber: 'L1', expiryDate: '2026-11-10', daysToExpiry: -6, quantityOnHand: 5 },
    { itemId: 'i2', itemName: 'SAMPLE Ok', batchNumber: 'L2', expiryDate: '2026-11-30', daysToExpiry: 14, quantityOnHand: 8 },
  ]);
  harness.Register('staff.doctorNames', () => [
    { doctorId: 'doc-profile-1', userId: UserIdFor('doctor'), displayName: 'Dr. Sample One' },
    { doctorId: 'doc-profile-2', userId: 'user-other', displayName: 'Dr. Sample Two' },
  ]);
}

export function RegisterBillingQueries(harness: Harness): void {
  harness.Register('billing.revenueByDay', (params) =>
    [
      { key: '2026-11-15', grossCents: 10000, refundsCents: 0 },
      { key: '2026-11-16', grossCents: 25050, refundsCents: 5000 },
    ].filter((row) => row.key >= String(params.from) && row.key <= String(params.to)),
  );
  harness.Register('billing.revenueByService', () => [{ key: 'svc-1', label: 'SAMPLE Consultation', grossCents: 30000, refundsCents: 5000 }]);
  harness.Register('billing.revenueByDoctor', () => [{ key: 'doc-profile-1', grossCents: 35050, refundsCents: 5000 }]);
  harness.Register('billing.paymentsByMethod', () => [
    { method: 'cash', count: 3, amountCents: 20000 },
    { method: 'card', count: 1, amountCents: 15050 },
  ]);
  harness.Register('billing.outstandingInvoices', () => [
    { invoiceId: 'inv-1', invoiceNumber: 'INV-000001', issuedAt: '2026-11-10T09:00:00.000Z', balanceCents: 12000 },
    { invoiceId: 'inv-2', invoiceNumber: 'INV-000002', issuedAt: '2026-08-01T09:00:00.000Z', balanceCents: 5000 },
  ]);
}
