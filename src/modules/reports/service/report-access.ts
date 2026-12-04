import type { ReportName } from '../types/report-types';

/**
 * Who may open which report (api-specification section 5 and the permission matrix): `reports.view` is held by
 * Admin, Doctor, Receptionist, BillingClerk and Pharmacist; the report list narrows it per role (BR-RPT-01).
 * Anything not listed is denied.
 */
export const REPORT_ROLES: Record<ReportName, readonly string[]> = {
  appointments: ['admin', 'receptionist', 'doctor'],
  patients: ['admin', 'receptionist'],
  revenue: ['admin', 'billing_clerk'],
  outstanding: ['admin', 'billing_clerk'],
  stock: ['admin', 'pharmacist'],
};

export const REPORT_TITLES: Record<ReportName, string> = {
  appointments: 'Appointments by status and day',
  patients: 'New patient registrations',
  revenue: 'Revenue',
  outstanding: 'Outstanding invoices',
  stock: 'Stock status and expiry',
};

export const REPORT_DESCRIPTIONS: Record<ReportName, string> = {
  appointments: 'Counts of appointments per day and status. Doctors see their own appointments only.',
  patients: 'Number of patients registered per day.',
  revenue: 'Payments net of approved refunds, by day, service or doctor.',
  outstanding: 'Unpaid invoice balances with ageing.',
  stock: 'Current stock per item, low-stock items and batches near expiry.',
};

/** Demo-only role with every permission (security-design 4.5): sees every report and every dashboard widget. */
export const SHOWCASE_ROLE = 'showcase';

export function CanOpenReport(roleId: string, name: ReportName): boolean {
  return roleId === SHOWCASE_ROLE || REPORT_ROLES[name].includes(roleId);
}

/** Dashboard widgets per role (US-RPT-001, data.json rbac.dashboardByRole). Nurses do not hold reports.view. */
export const ROLE_WIDGETS: ReadonlyMap<string, readonly string[]> = new Map([
  ['admin', ['todayAppointments', 'patientsTotal', 'revenueToday', 'lowStock', 'auditAlerts']],
  ['doctor', ['myQueue', 'myAppointments', 'myOpenVisits', 'myPrescriptionsToday']],
  ['receptionist', ['todayAppointments', 'waitingQueue', 'newPatientsToday']],
  ['billing_clerk', ['outstandingInvoices', 'revenueToday', 'paymentsByMethod']],
  ['pharmacist', ['pendingDispense', 'lowStock', 'nearExpiry']],
  [
    SHOWCASE_ROLE,
    [
      'todayAppointments', 'waitingQueue', 'newPatientsToday', 'patientsTotal', 'myQueue', 'myAppointments',
      'myOpenVisits', 'myPrescriptionsToday', 'revenueToday', 'outstandingInvoices', 'paymentsByMethod',
      'lowStock', 'nearExpiry', 'pendingDispense', 'auditAlerts',
    ],
  ],
]);

export function WidgetsForRole(roleId: string): readonly string[] {
  return ROLE_WIDGETS.get(roleId) ?? [];
}

/** Doctors are scoped to their own data (minimum necessary). */
export const DOCTOR_ROLE = 'doctor';
