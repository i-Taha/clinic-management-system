import type { AllergySummary } from '../../patients';
import type { Actor } from './visit-types';

/** Minimal appointment view VIS needs (APT public interface `GetAppointment`). */
export interface AppointmentInfo {
  id: string;
  patientId: string;
  doctorId: string;
  status: 'scheduled' | 'checked_in' | 'in_consultation' | 'completed' | 'cancelled' | 'no_show';
}

export interface StaffInfo {
  id: string;
  userId: string;
  displayName: string;
  isDoctor: boolean;
}

/** PAT public interface as used by VIS. */
export interface PatientPort {
  Exists(patientId: string): boolean;
  IsActive(patientId: string): boolean;
  GetAllergies(patientId: string, actor: Actor): AllergySummary | null;
  GetDisplayName(patientId: string, actor: Actor): string | null;
}

/** APT public interface as used by VIS (APT moves its own status by reacting to VisitStarted/VisitCompleted). */
export interface AppointmentPort {
  GetAppointment(appointmentId: string): AppointmentInfo | null;
}

/** AUT public interface as used by VIS. */
export interface StaffPort {
  GetStaffProfile(staffId: string): StaffInfo | null;
  /** Display name of a doctor by USER id (note and addendum authors are users); null when not a listed doctor. */
  FindDoctorName(userId: string): string | null;
}

export interface ExternalPorts {
  patients: PatientPort;
  appointments: AppointmentPort;
  staff: StaffPort;
}
