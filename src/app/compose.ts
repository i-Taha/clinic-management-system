import * as audit from '../modules/audit';
import * as auth from '../modules/auth';
import * as settings from '../modules/settings';
import * as patients from '../modules/patients';
import * as appointments from '../modules/appointments';
import * as visits from '../modules/visits';
import * as inventory from '../modules/inventory';
import * as prescriptions from '../modules/prescriptions';
import * as billing from '../modules/billing';
import * as reports from '../modules/reports';
import type { ModuleRegistration } from './module-loader';
import type { ModuleFactory, ModuleManifest } from '../shared/module-api';

interface ModuleEntry {
  manifest: ModuleManifest;
  CreateModule: ModuleFactory;
}

/**
 * Composition root: the ONLY place that imports every module's public interface (index.ts).
 * Load order follows the dependency layers (architecture 3.3): AUD, AUT, SET, PAT, APT, VIS, INV, RX, BIL, RPT.
 */
const ENTRIES: ModuleEntry[] = [
  audit,
  auth,
  settings,
  patients,
  appointments,
  visits,
  inventory,
  prescriptions,
  billing,
  reports,
];

export function GetModuleRegistrations(): ModuleRegistration[] {
  return ENTRIES.map((entry) => ({
    code: entry.manifest.code,
    manifest: entry.manifest,
    factory: entry.CreateModule,
  }));
}
