import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import manifestJson from './module.manifest.json';
import { RegisterReportQueries } from './reports/report-queries';
import { RegisterClinicalRoutes } from './routes/clinical-routes';
import { RegisterConsentRoutes } from './routes/consent-routes';
import { RegisterPatientRoutes } from './routes/patient-routes';
import { RegisterPatientStatusRoutes } from './routes/patient-status-routes';
import { CreatePatientServices, type PatientServices } from './service/patient-services';
import type { FutureAppointmentCheck } from './service/service-deps';
import type { AllergySummary } from './types/clinical-types';
import type { PatientDto, ViewerContext } from './types/patient-types';

export type { AllergySummary, PatientDto, ViewerContext, FutureAppointmentCheck };

export const manifest = manifestJson as ModuleManifest;

/** Services of the running module instance; set by CreateModule (the public functions below delegate to it). */
let active: PatientServices | null = null;

function Active(): PatientServices {
  if (!active) throw new Error('Patients module (PAT) is not initialized');
  return active;
}

/**
 * Patients (PAT, M2). Public interface of this module = this file only; other modules import nothing else.
 * Route registration order matters: static paths (`/patients/privacy-notice`) before `/patients/:id`.
 */
export function CreateModule(ctx: ModuleContext): ClinicModule {
  const services = CreatePatientServices(ctx);
  RegisterReportQueries(ctx);
  const router = ctx.http.CreateRouter();
  RegisterConsentRoutes(router, ctx, services);
  RegisterPatientRoutes(router, ctx, services);
  RegisterPatientStatusRoutes(router, ctx, services);
  RegisterClinicalRoutes(router, ctx, services);
  active = services;
  return {
    code: 'PAT',
    manifest,
    router,
    Shutdown() {
      if (active === services) active = null;
    },
  };
}

/** Patient summary for another module. Masked unless the viewer holds patients.read_full. Null when unknown. Audited. */
export function GetPatientSummary(patientId: string, viewer: ViewerContext): PatientDto | null {
  return Active().patients.FindPatientOrNull(patientId, viewer, 'interface');
}

/** True when a patient record with this id exists (active or not). No PHI involved, not audited. */
export function PatientExists(patientId: string): boolean {
  const { deps } = Active();
  return deps.patients.FindExistence(deps.ctx.db, patientId).exists;
}

/** Additive to component-design: lets APT block bookings for deactivated patients (TC-PAT-021). */
export function IsPatientActive(patientId: string): boolean {
  const { deps } = Active();
  return deps.patients.FindExistence(deps.ctx.db, patientId).isActive;
}

/** Active allergy entries for safety checks (advisory only, G-09). Null when the patient does not exist. */
export function GetAllergies(patientId: string, viewer?: ViewerContext): AllergySummary | null {
  return Active().allergies.GetActiveAllergies(patientId, viewer ?? null);
}

/** "Last, First" for headers and lists; null when unknown. Audited as a patient read. */
export function GetPatientDisplayName(patientId: string, viewer: ViewerContext): string | null {
  const dto = Active().patients.FindPatientOrNull(patientId, viewer, 'interface.displayName');
  return dto ? `${dto.lastName}, ${dto.firstName}` : null;
}

/** APT registers its "has future appointments" check here (BR-PAT-05); until then deactivation is not blocked. */
export function RegisterFutureAppointmentCheck(check: FutureAppointmentCheck): void {
  Active().deps.futureAppointments.Check = check;
}
