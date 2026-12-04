/**
 * Role and permission reference data. Source: specs/security-design.md section 4.1 (the matrix is authoritative).
 * Any change here needs a change request and a compliance-matrix update.
 */
export const ROLE_IDS = ['admin', 'doctor', 'nurse', 'receptionist', 'billing_clerk', 'pharmacist'] as const;
export type RoleId = (typeof ROLE_IDS)[number];

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
}

export const ROLE_DEFINITIONS: readonly RoleDefinition[] = [
  { id: 'admin', name: 'Admin', description: 'Administers users, settings, backups and audit (no clinical content)' },
  { id: 'doctor', name: 'Doctor', description: 'Clinical care: visits, notes, prescriptions, lab orders' },
  { id: 'nurse', name: 'Nurse', description: 'Vitals, queue, lab results, patient updates' },
  { id: 'receptionist', name: 'Receptionist', description: 'Patient registration, appointments, check-in' },
  { id: 'billing_clerk', name: 'BillingClerk', description: 'Invoices, payments, refund requests' },
  { id: 'pharmacist', name: 'Pharmacist', description: 'Inventory and dispensing' },
];

/**
 * DEMO-ONLY EXCEPTION to least privilege (security-design 4.5, CHG-014): the `showcase` role holds EVERY permission.
 * It is kept outside ROLE_IDS / ROLE_DEFINITIONS (the six real roles) and only works while DEMO_SHOWCASE_ENABLED=true.
 */
export const SHOWCASE_ROLE_ID = 'showcase';
export const SHOWCASE_ROLE: RoleDefinition = {
  id: SHOWCASE_ROLE_ID,
  name: 'Showcase',
  description: 'Demo presenter: every permission, for demonstrations only',
};
export const SHOWCASE_BANNER = 'Showcase account: has every permission, for demonstration only';

/** True for the demo-only role. */
export function IsShowcaseRole(roleId: string): boolean {
  return roleId === SHOWCASE_ROLE_ID;
}

export interface PermissionDefinition {
  id: string;
  description: string;
  roles: readonly RoleId[];
}

const ALL_ROLES = ROLE_IDS;

/** `auth.changeOwnPassword` is listed in component-design (M1) for all roles; it is not in the 4.1 matrix. */
export const PERMISSION_DEFINITIONS: readonly PermissionDefinition[] = [
  { id: 'users.read', description: 'View users and roles', roles: ['admin'] },
  { id: 'users.manage', description: 'Create, edit, deactivate users and reset passwords', roles: ['admin'] },
  { id: 'auth.changeOwnPassword', description: 'Change own password', roles: ALL_ROLES },
  { id: 'breakglass.use', description: 'Use time-boxed emergency access', roles: ['doctor', 'nurse'] },
  { id: 'breakglass.review', description: 'Review break-glass events', roles: ['admin'] },
  { id: 'audit.read', description: 'View the audit log', roles: ['admin'] },
  { id: 'audit.verify', description: 'Verify audit chain integrity', roles: ['admin'] },
  { id: 'audit.export', description: 'Export the audit log', roles: ['admin'] },
  { id: 'settings.manage', description: 'Manage clinic settings', roles: ['admin'] },
  { id: 'modules.manage', description: 'Enable or disable optional modules', roles: ['admin'] },
  { id: 'backup.manage', description: 'Create and restore backups', roles: ['admin'] },
  { id: 'patients.read', description: 'View patients (masked demographics)', roles: ALL_ROLES },
  {
    id: 'patients.read_full',
    description: 'View unmasked patient demographics',
    roles: ['doctor', 'nurse', 'receptionist'],
  },
  { id: 'patients.create', description: 'Register patients', roles: ['receptionist'] },
  { id: 'patients.update', description: 'Update patient demographics', roles: ['nurse', 'receptionist'] },
  { id: 'patients.deactivate', description: 'Deactivate patients', roles: ['admin'] },
  { id: 'allergies.read', description: 'View allergies', roles: ['doctor', 'nurse', 'pharmacist'] },
  { id: 'allergies.manage', description: 'Manage allergies and conditions', roles: ['doctor', 'nurse'] },
  { id: 'consents.manage', description: 'Manage patient consents', roles: ['receptionist'] },
  {
    id: 'appointments.read',
    description: 'View appointments',
    roles: ['admin', 'doctor', 'nurse', 'receptionist'],
  },
  { id: 'appointments.book', description: 'Book appointments', roles: ['receptionist'] },
  { id: 'appointments.cancel', description: 'Cancel appointments', roles: ['admin', 'receptionist'] },
  { id: 'schedules.manage', description: 'Manage doctor schedules', roles: ['admin'] },
  { id: 'queue.manage', description: 'Manage check-in and walk-in queue', roles: ['nurse', 'receptionist'] },
  { id: 'visits.read', description: 'View visits', roles: ['doctor', 'nurse'] },
  { id: 'visits.start', description: 'Start or open a visit', roles: ['doctor', 'nurse'] },
  { id: 'visits.write', description: 'Edit and complete visit content', roles: ['doctor'] },
  { id: 'vitals.write', description: 'Record vitals', roles: ['doctor', 'nurse'] },
  { id: 'diagnoses.write', description: 'Record diagnoses', roles: ['doctor'] },
  { id: 'notes.write', description: 'Write clinical notes', roles: ['doctor'] },
  { id: 'notes.sign', description: 'Sign clinical notes', roles: ['doctor'] },
  { id: 'notes.addendum', description: 'Add addenda to signed notes', roles: ['doctor'] },
  { id: 'rx.read', description: 'View prescriptions', roles: ['doctor', 'nurse', 'pharmacist'] },
  { id: 'rx.write', description: 'Write prescriptions', roles: ['doctor'] },
  { id: 'lab.order', description: 'Order lab tests', roles: ['doctor'] },
  { id: 'rx.print', description: 'Print prescriptions', roles: ['doctor', 'pharmacist'] },
  { id: 'lab.read', description: 'View lab orders and results', roles: ['doctor', 'nurse'] },
  { id: 'lab.result', description: 'Enter lab results', roles: ['nurse'] },
  { id: 'billing.read', description: 'View billing data', roles: ['admin', 'billing_clerk'] },
  { id: 'catalogue.manage', description: 'Manage the service catalogue', roles: ['admin', 'billing_clerk'] },
  { id: 'invoices.create', description: 'Create invoices', roles: ['billing_clerk'] },
  { id: 'invoices.issue', description: 'Issue invoices', roles: ['billing_clerk'] },
  { id: 'invoices.void', description: 'Void invoices', roles: ['admin', 'billing_clerk'] },
  { id: 'payments.record', description: 'Record payments', roles: ['billing_clerk'] },
  { id: 'refunds.request', description: 'Request refunds', roles: ['billing_clerk'] },
  { id: 'billing.print', description: 'Print billing documents', roles: ['admin', 'billing_clerk'] },
  { id: 'refunds.approve', description: 'Approve refunds (approver differs from requester)', roles: ['admin'] },
  { id: 'inventory.read', description: 'View inventory and catalogue', roles: ['admin', 'doctor', 'pharmacist'] },
  { id: 'inventory.manage', description: 'Manage stock', roles: ['pharmacist'] },
  { id: 'inventory.dispense', description: 'Dispense medication', roles: ['pharmacist'] },
  {
    id: 'reports.view',
    description: 'View role-scoped reports',
    roles: ['admin', 'doctor', 'receptionist', 'billing_clerk', 'pharmacist'],
  },
  { id: 'reports.export', description: 'Export reports (reason required)', roles: ['admin'] },
];
