import {
  appointmentStatusRows,
  auditIntegritySummary,
  dayCountRows,
  expiringBatchRows,
  outstandingInvoiceRows,
  patientTotals,
  paymentMethodRows,
  pendingDispense,
  QUERY,
  revenueRows,
  stockStatusRows,
  visitSummary,
} from '../types/query-contract';
import type { Actor, ColumnKind, Widget, WidgetItem } from '../types/report-types';
import { DOCTOR_ROLE, SHOWCASE_ROLE } from './report-access';
import { UnavailableNote, type ReportDeps } from './report-support';

export interface WidgetContext {
  deps: ReportDeps;
  actor: Actor;
  today: string;
}

type Builder = (context: WidgetContext) => Widget;

const MAX_LISTED_ITEMS = 5;

function Make(
  id: string,
  title: string,
  value: number,
  items: WidgetItem[] = [],
  valueKind: ColumnKind = 'int',
): Widget {
  return { id, title, kind: items.length > 0 ? 'breakdown' : 'stat', available: true, unavailableNote: null, value, valueKind, items };
}

function Unavailable(id: string, title: string, note: string): Widget {
  return { id, title, kind: 'stat', available: false, unavailableNote: note, value: null, valueKind: 'int', items: [] };
}

function Sum(rows: ReadonlyArray<{ count: number }>): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

function DoctorScope(context: WidgetContext): { doctorId: string } | null {
  const doctorId = context.deps.directory.DoctorIdForUser(context.actor.userId);
  return doctorId ? { doctorId } : null;
}

function AppointmentCounts(context: WidgetContext, scope: Record<string, unknown>) {
  const range = { from: context.today, to: context.today, ...scope };
  return context.deps.gateway.Run(QUERY.appointmentsCountByStatus, appointmentStatusRows, range);
}

function Count(rows: ReadonlyArray<{ status: string; count: number }>, status: string): number {
  return rows.find((row) => row.status === status)?.count ?? 0;
}

function StatusItems(rows: ReadonlyArray<{ status: string; count: number }>): WidgetItem[] {
  const label = (status: string): string => status.replace(/_/g, ' ').replace(/^./, (char) => char.toUpperCase());
  return rows.map((row) => ({ label: label(row.status), value: row.count, kind: 'int' }));
}

const todayAppointments: Builder = (context) => {
  const rows = AppointmentCounts(context, {});
  return rows ? Make('todayAppointments', 'Appointments today', Sum(rows), StatusItems(rows)) : Unavailable('todayAppointments', 'Appointments today', UnavailableNote('Appointment'));
};

const myAppointments: Builder = (context) => {
  const scope = DoctorScope(context);
  const rows = scope ? AppointmentCounts(context, scope) : null;
  return rows ? Make('myAppointments', 'My appointments today', Sum(rows), StatusItems(rows)) : Unavailable('myAppointments', 'My appointments today', 'Your doctor profile or appointment data is not available.');
};

function QueueWidget(id: string, title: string, rows: ReturnType<typeof AppointmentCounts>): Widget {
  if (!rows) return Unavailable(id, title, UnavailableNote('Appointment'));
  const waiting = Count(rows, 'checked_in');
  const inConsultation = Count(rows, 'in_consultation');
  return Make(id, title, waiting, [
    { label: 'Waiting', value: waiting, kind: 'int' },
    { label: 'In consultation', value: inConsultation, kind: 'int' },
  ]);
}

const myQueue: Builder = (context) => {
  const scope = DoctorScope(context);
  return QueueWidget('myQueue', 'My queue', scope ? AppointmentCounts(context, scope) : null);
};

const waitingQueue: Builder = (context) => QueueWidget('waitingQueue', 'Waiting room', AppointmentCounts(context, {}));

const newPatientsToday: Builder = (context) => {
  const rows = context.deps.gateway.Run(QUERY.patientsRegisteredByDay, dayCountRows, { from: context.today, to: context.today });
  return rows ? Make('newPatientsToday', 'New patients today', Sum(rows)) : Unavailable('newPatientsToday', 'New patients today', UnavailableNote('Patient'));
};

const patientsTotal: Builder = (context) => {
  const totals = context.deps.gateway.Run(QUERY.patientsTotals, patientTotals);
  return totals
    ? Make('patientsTotal', 'Patients', totals.active, [
        { label: 'Active', value: totals.active, kind: 'int' },
        { label: 'All records', value: totals.total, kind: 'int' },
      ])
    : Unavailable('patientsTotal', 'Patients', UnavailableNote('Patient'));
};

const myOpenVisits: Builder = (context) => {
  const scope = DoctorScope(context);
  const summary = scope
    ? context.deps.gateway.Run(QUERY.visitsSummary, visitSummary, { from: context.today, to: context.today, ...scope })
    : null;
  return summary
    ? Make('myOpenVisits', 'My open visits', summary.openNow, [
        { label: 'Started today', value: summary.startedInRange, kind: 'int' },
        { label: 'Completed today', value: summary.completedInRange, kind: 'int' },
      ])
    : Unavailable('myOpenVisits', 'My open visits', 'Your doctor profile or visit data is not available.');
};

const myPrescriptionsToday: Builder = (context) => {
  const scope = DoctorScope(context);
  const rows = scope
    ? context.deps.gateway.Run(QUERY.prescriptionsIssuedByDay, dayCountRows, { from: context.today, to: context.today, ...scope })
    : null;
  return rows
    ? Make('myPrescriptionsToday', 'My prescriptions today', Sum(rows))
    : Unavailable('myPrescriptionsToday', 'My prescriptions today', UnavailableNote('Prescription'));
};

const revenueToday: Builder = (context) => {
  const rows = context.deps.gateway.Run(QUERY.billingRevenueByDay, revenueRows, { from: context.today, to: context.today });
  if (!rows) return Unavailable('revenueToday', 'Revenue today', UnavailableNote('Billing'));
  const net = rows.reduce((total, row) => total + row.grossCents - row.refundsCents, 0);
  return Make('revenueToday', 'Revenue today', net, [], 'money');
};

const outstandingInvoices: Builder = (context) => {
  const rows = context.deps.gateway.Run(QUERY.billingOutstandingInvoices, outstandingInvoiceRows, { asOf: context.today });
  if (!rows) return Unavailable('outstandingInvoices', 'Outstanding invoices', UnavailableNote('Billing'));
  return Make('outstandingInvoices', 'Outstanding invoices', rows.reduce((total, row) => total + row.balanceCents, 0), [
    { label: 'Open invoices', value: rows.length, kind: 'int' },
  ], 'money');
};

const paymentsByMethod: Builder = (context) => {
  const rows = context.deps.gateway.Run(QUERY.billingPaymentsByMethod, paymentMethodRows, { from: context.today, to: context.today });
  if (!rows) return Unavailable('paymentsByMethod', 'Payments today by method', UnavailableNote('Billing'));
  const items = rows.map((row): WidgetItem => ({ label: row.method, value: row.amountCents, kind: 'money' }));
  return Make('paymentsByMethod', 'Payments today by method', rows.reduce((total, row) => total + row.amountCents, 0), items, 'money');
};

const lowStock: Builder = (context) => {
  const rows = context.deps.gateway.Run(QUERY.inventoryStockStatus, stockStatusRows, { today: context.today });
  if (!rows) return Unavailable('lowStock', 'Low stock', UnavailableNote('Inventory'));
  const low = rows.filter((row) => row.isLow);
  return Make('lowStock', 'Low stock', low.length, low.slice(0, MAX_LISTED_ITEMS).map((row) => ({ label: row.name, value: row.availableQuantity, kind: 'int' })));
};

const nearExpiry: Builder = (context) => {
  const withinDays = context.deps.NearExpiryDays();
  const rows = context.deps.gateway.Run(QUERY.inventoryExpiringBatches, expiringBatchRows, { today: context.today, withinDays });
  if (!rows) return Unavailable('nearExpiry', 'Near expiry', UnavailableNote('Inventory'));
  return Make('nearExpiry', 'Near expiry', rows.filter((row) => row.daysToExpiry > 0).length, [
    { label: `Within ${withinDays} days`, value: rows.filter((row) => row.daysToExpiry > 0).length, kind: 'int' },
    { label: 'Already expired', value: rows.filter((row) => row.daysToExpiry <= 0).length, kind: 'int' },
  ]);
};

const pendingDispenseWidget: Builder = (context) => {
  const pending = context.deps.gateway.Run(QUERY.prescriptionsPendingDispense, pendingDispense);
  return pending
    ? Make('pendingDispense', 'Waiting to dispense', pending.count)
    : Unavailable('pendingDispense', 'Waiting to dispense', UnavailableNote('Prescription'));
};

const auditAlerts: Builder = (context) => {
  const summary = context.deps.gateway.Run(QUERY.auditIntegritySummary, auditIntegritySummary);
  if (!summary) return Unavailable('auditAlerts', 'Audit alerts', UnavailableNote('Audit'));
  return Make('auditAlerts', 'Audit alerts', (summary.chainOk ? 0 : 1) + summary.openBreakGlassReviews, [
    { label: 'Integrity check failed', value: summary.chainOk ? 0 : 1, kind: 'int' },
    { label: 'Break-glass reviews open', value: summary.openBreakGlassReviews, kind: 'int' },
  ]);
};

export const WIDGET_BUILDERS: Record<string, Builder> = {
  todayAppointments,
  myAppointments,
  myQueue,
  waitingQueue,
  newPatientsToday,
  patientsTotal,
  myOpenVisits,
  myPrescriptionsToday,
  revenueToday,
  outstandingInvoices,
  paymentsByMethod,
  lowStock,
  nearExpiry,
  pendingDispense: pendingDispenseWidget,
  auditAlerts,
};

/**
 * Doctor-scoped widgets must only ever be built for the doctor role (and the demo-only showcase role, which also
 * lists them): their values depend on the user, so they are cached per user.
 */
export function IsDoctorScoped(roleId: string): boolean {
  return roleId === DOCTOR_ROLE || roleId === SHOWCASE_ROLE;
}
