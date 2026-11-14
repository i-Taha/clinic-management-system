import type { ModuleCode } from '../../../shared/module-api';

export interface CatalogEntry {
  code: ModuleCode;
  name: string;
  /** Core modules can never be disabled (BR-SET-05). */
  core: boolean;
  description: string;
}

/**
 * Static catalogue of the system's modules. SET cannot import other modules (isolation), so the
 * names live here; the effective runtime state (ok/degraded) is served by GET /system/modules.
 */
export const MODULE_CATALOG: readonly CatalogEntry[] = [
  { code: 'AUD', name: 'Audit & Compliance', core: true, description: 'Tamper-evident audit trail' },
  { code: 'AUT', name: 'Authentication & Access', core: true, description: 'Sign-in, roles, sessions' },
  { code: 'SET', name: 'Settings & Backup', core: true, description: 'Settings, modules, backup, restore' },
  { code: 'PAT', name: 'Patients', core: false, description: 'Patient registry' },
  { code: 'APT', name: 'Appointments', core: false, description: 'Scheduling and check-in' },
  { code: 'VIS', name: 'Visits', core: false, description: 'Visits, vitals, clinical notes' },
  { code: 'INV', name: 'Inventory', core: false, description: 'Medication and supply stock' },
  { code: 'RX', name: 'Prescriptions', core: false, description: 'Prescriptions and dispensing' },
  { code: 'BIL', name: 'Billing', core: false, description: 'Invoices, payments, refunds' },
  { code: 'RPT', name: 'Reports', core: false, description: 'Dashboards and reports' },
];

export const CORE_MODULE_CODES: ReadonlySet<string> = new Set(
  MODULE_CATALOG.filter((entry) => entry.core).map((entry) => entry.code),
);

export function FindCatalogEntry(code: string): CatalogEntry | undefined {
  return MODULE_CATALOG.find((entry) => entry.code === code);
}
