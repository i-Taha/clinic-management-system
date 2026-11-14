import type { ClinicModule, ModuleContext } from '../../shared/module-api';
import { RegisterFutureAppointmentCheck } from '../patients';
import { aptManifest, BuildAppointmentsModule } from './module-factory';
import { RegisterReportQueries } from './reports/report-queries';
import type { AptServices } from './service/apt-services';
import { CreateDoctorDirectory, CreatePatientDirectory } from './service/real-ports';
import type { AppointmentSummary } from './types/appointment-types';

export type { AppointmentSummary };
export const manifest = aptManifest;

/** Services of the running module instance; set by CreateModule (the public functions below delegate to it). */
let active: AptServices | null = null;

function Active(): AptServices {
  if (!active) throw new Error('Appointments module (APT) is not initialized');
  return active;
}

/**
 * Appointments (APT, M3). Public interface of this module = this file only; other modules import nothing else.
 */
export function CreateModule(ctx: ModuleContext): ClinicModule {
  const { module, services } = BuildAppointmentsModule(ctx, CreatePatientDirectory(), CreateDoctorDirectory());
  active = services;
  RegisterReportQueries(ctx);
  try {
    RegisterFutureAppointmentCheck(
      (patientId) =>
        services.deps.appointments.ListFutureActiveForPatient(ctx.db, patientId, ctx.clock.NowIso()).length > 0,
    );
  } catch (error) {
    ctx.logger.Warn('could not register the future-appointment check with PAT', {
      reason: error instanceof Error ? error.message : 'unknown',
    });
  }
  return {
    ...module,
    Shutdown() {
      if (active === services) active = null;
    },
  };
}

/** Appointment without PHI (ids, times, status) or null. Not audited: no patient data is returned. */
export function GetAppointment(id: string): AppointmentSummary | null {
  return Active().status.GetSummary(id);
}

/** Checked-in -> In-consultation (BR-APT-06). Throws 422 for other states; repeat calls are no-ops. */
export function MarkInConsultation(id: string, actorUserId?: string): AppointmentSummary {
  return Active().status.MarkInConsultation(id, actorUserId);
}

/** In-consultation -> Completed (BR-APT-06). Throws 422 for other states; repeat calls are no-ops. */
export function MarkCompleted(id: string, actorUserId?: string): AppointmentSummary {
  return Active().status.MarkCompleted(id, actorUserId);
}

/** All appointments of a doctor on a local date (YYYY-MM-DD), any status, in time order. */
export function ListDoctorDay(doctorId: string, date: string): AppointmentSummary[] {
  return Active().status.ListDoctorDay(doctorId, date);
}
