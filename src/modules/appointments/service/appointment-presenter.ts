import type { AptDeps } from './apt-deps';
import type { Actor, AppointmentDto, AppointmentRow, AppointmentSummary } from '../types/appointment-types';

export function ToSummary(row: AppointmentRow): AppointmentSummary {
  return {
    id: row.id,
    patientId: row.patientId,
    doctorId: row.doctorId,
    startAt: row.startAt,
    endAt: row.endAt,
    type: row.appointmentType,
    status: row.status,
    queueNumber: row.queueNumber,
  };
}

/** Builds DTOs for one request; patient and doctor lookups are cached for the duration of the call. */
export class AppointmentPresenter {
  private readonly names = new Map<string, string | null>();
  private readonly inactive = new Map<string, boolean>();
  private readonly doctorNames = new Map<string, string | null>();

  constructor(
    private readonly deps: AptDeps,
    private readonly actor: Actor,
  ) {}

  private PatientName(patientId: string): string | null {
    if (!this.names.has(patientId)) this.names.set(patientId, this.deps.patients.DisplayName(patientId, this.actor));
    return this.names.get(patientId) ?? null;
  }

  private PatientInactive(patientId: string): boolean {
    if (!this.inactive.has(patientId)) this.inactive.set(patientId, !this.deps.patients.IsActive(patientId));
    return this.inactive.get(patientId) === true;
  }

  private DoctorName(doctorId: string): string | null {
    if (!this.doctorNames.has(doctorId)) this.doctorNames.set(doctorId, this.deps.doctors.Find(doctorId)?.name ?? null);
    return this.doctorNames.get(doctorId) ?? null;
  }

  ToDto(row: AppointmentRow, withReason: boolean): AppointmentDto {
    const dto: AppointmentDto = {
      id: row.id,
      patientId: row.patientId,
      patientName: this.PatientName(row.patientId),
      patientInactive: this.PatientInactive(row.patientId),
      doctorId: row.doctorId,
      doctorName: this.DoctorName(row.doctorId),
      startAt: row.startAt,
      endAt: row.endAt,
      type: row.appointmentType,
      status: row.status,
      queueDate: row.queueDate,
      queueNumber: row.queueNumber,
      checkedInAt: row.checkedInAt,
      cancelledAt: row.cancelledAt,
      cancelReason: row.cancelReason,
      rescheduledFromId: row.rescheduledFromId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
    if (withReason) dto.reason = this.deps.appointments.DecryptReason(row);
    return dto;
  }
}
