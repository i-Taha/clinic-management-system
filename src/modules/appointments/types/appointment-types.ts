import type { SessionContext } from '../../../shared/contracts';

export const APPOINTMENT_STATUSES = [
  'scheduled',
  'checked_in',
  'in_consultation',
  'completed',
  'cancelled',
  'no_show',
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
export type AppointmentType = 'scheduled' | 'walk_in';

/** Statuses that occupy a doctor slot (mirrors the partial unique index in migration 001). */
export const ACTIVE_STATUSES: readonly AppointmentStatus[] = ['scheduled', 'checked_in', 'in_consultation'];

/** Who is acting. `userId` is null for system actors (event handlers). Built from the session. */
export interface Actor {
  userId: string | null;
  username: string | null;
  roleId: string | null;
  sourceIp: string | null;
  permissions: readonly string[];
}

export function ActorFromSession(session: SessionContext, sourceIp: string | null): Actor {
  return {
    userId: session.userId,
    username: session.username,
    roleId: session.roleId,
    sourceIp,
    permissions: session.permissions,
  };
}

export const SYSTEM_ACTOR: Actor = {
  userId: null,
  username: 'system',
  roleId: null,
  sourceIp: null,
  permissions: [],
};

/** Row as stored (reason still encrypted). */
export interface AppointmentRow {
  id: string;
  patientId: string;
  doctorId: string;
  startAt: string;
  endAt: string;
  appointmentType: AppointmentType;
  status: AppointmentStatus;
  reasonEnc: string | null;
  queueDate: string | null;
  queueNumber: number | null;
  checkedInAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  rescheduledFromId: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AppointmentDto {
  id: string;
  patientId: string;
  /** "Last, First" from PAT; null when unavailable. */
  patientName: string | null;
  /** True when the patient was deactivated after booking (future appointments are flagged, not deleted). */
  patientInactive: boolean;
  doctorId: string;
  doctorName: string | null;
  startAt: string;
  endAt: string;
  type: AppointmentType;
  status: AppointmentStatus;
  /** Only present on single-appointment responses (minimum necessary). */
  reason?: string | null;
  queueDate: string | null;
  queueNumber: number | null;
  checkedInAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  rescheduledFromId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** PHI-free view for other modules (ListDoctorDay / GetAppointment). */
export interface AppointmentSummary {
  id: string;
  patientId: string;
  doctorId: string;
  startAt: string;
  endAt: string;
  type: AppointmentType;
  status: AppointmentStatus;
  queueNumber: number | null;
}

export interface ScheduleRuleRow {
  id: string;
  doctorId: string;
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  isActive: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface ScheduleRuleDto {
  id: string;
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface TimeOffRow {
  id: string;
  doctorId: string;
  startsAt: string;
  endsAt: string;
  reason: string | null;
  createdBy: string;
  createdAt: string;
}

export interface SlotDto {
  startAt: string;
  endAt: string;
}

export interface DoctorInfo {
  id: string;
  name: string;
}

/** Patient lookups APT needs from PAT (wired to the PAT public interface in the module factory). */
export interface PatientDirectoryPort {
  Exists(patientId: string): boolean;
  IsActive(patientId: string): boolean;
  DisplayName(patientId: string, actor: Actor): string | null;
}

/** Doctor lookups APT needs from AUT (staff profile id = doctor id). */
export interface DoctorDirectoryPort {
  Find(doctorId: string): DoctorInfo | null;
}
