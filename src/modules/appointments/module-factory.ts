import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import { CreatePatientDeactivatedSubscription } from './events/patient-deactivated-handler';
import { CreateVisitSubscriptions } from './events/visit-handlers';
import manifestJson from './module.manifest.json';
import { RegisterAppointmentRoutes } from './routes/appointment-routes';
import { RegisterQueueRoutes } from './routes/queue-routes';
import { RegisterScheduleRoutes } from './routes/schedule-routes';
import { CreateAptServices, type AptServices } from './service/apt-services';
import type { DoctorDirectoryPort, PatientDirectoryPort } from './types/appointment-types';

export const aptManifest = manifestJson as ModuleManifest;

export interface AptModuleHandle {
  module: ClinicModule;
  services: AptServices;
}

/**
 * Builds the module from its collaborators. `index.ts` passes the real PAT/AUT adapters; tests pass fakes
 * (PAT and AUT are separate modules that may not be loaded in a unit test).
 */
export function BuildAppointmentsModule(
  ctx: ModuleContext,
  patients: PatientDirectoryPort,
  doctors: DoctorDirectoryPort,
): AptModuleHandle {
  const services = CreateAptServices(ctx, patients, doctors);
  const router = ctx.http.CreateRouter();
  RegisterScheduleRoutes(router, ctx, services);
  RegisterAppointmentRoutes(router, ctx, services);
  RegisterQueueRoutes(router, ctx, services);
  const module: ClinicModule = {
    code: 'APT',
    manifest: aptManifest,
    router,
    subscriptions: [...CreateVisitSubscriptions(services), CreatePatientDeactivatedSubscription(services)],
  };
  return { module, services };
}
