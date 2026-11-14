import { AppError } from '../../../shared/http';
import { DefaultSlotMinutes, IsUniqueViolation, RecordAudit, TodayLocal, type AptDeps } from './apt-deps';
import { AppointmentPresenter } from './appointment-presenter';
import { AppointmentStatusMachine } from './appointment-status-machine';
import { PATIENT_CONFLICT_MESSAGE, SLOT_CONFLICT_MESSAGE } from './conflict-service';
import { AddMinutesIso, ToLocalDate } from '../types/time-utils';
import type { Actor, AppointmentDto, AppointmentRow } from '../types/appointment-types';

/** US-APT-005: check-in, walk-ins and the daily queue (numbers restart every local day). */
export class QueueService {
  constructor(private readonly deps: AptDeps) {}

  private Load(id: string): AppointmentRow {
    const row = this.deps.appointments.FindById(this.deps.ctx.db, id);
    if (!row) throw AppError.NotFound('Appointment not found');
    return row;
  }

  /** BR-APT-08 for check-in and walk-ins. */
  private RequireActivePatient(patientId: string): void {
    if (!this.deps.patients.Exists(patientId)) throw AppError.NotFound('Patient not found');
    if (!this.deps.patients.IsActive(patientId)) {
      throw AppError.BusinessRule('BR-APT-08', 'Only active patients can be checked in. This patient is deactivated.');
    }
  }

  CheckIn(id: string, actor: Actor): AppointmentDto {
    const { ctx, appointments, queue } = this.deps;
    const row = this.Load(id);
    AppointmentStatusMachine.Assert(row.status, 'checked_in');
    this.RequireActivePatient(row.patientId);
    const today = TodayLocal(this.deps);
    if (ToLocalDate(new Date(row.startAt)) !== today) {
      throw AppError.BusinessRule('BR-APT-06', 'Only appointments scheduled for today can be checked in.');
    }
    const updated = ctx.WithTransaction((db) => {
      const number = queue.Next(db, today);
      appointments.MarkCheckedIn(db, id, today, number, ctx.clock.NowIso(), actor.userId ?? '');
      RecordAudit(this.deps, db, actor, {
        action: 'appointment.checked_in',
        entityId: id,
        summary: `queueNumber=${number}`,
      });
      return this.Load(id);
    });
    ctx.Publish('PatientCheckedIn', { appointmentId: id });
    return new AppointmentPresenter(this.deps, actor).ToDto(updated, false);
  }

  /** Walk-ins skip availability (BR-APT-04) but never double-book the patient. */
  RegisterWalkIn(
    input: { patientId: string; doctorId: string; reason?: string | null },
    actor: Actor,
  ): AppointmentDto {
    const { ctx, appointments, queue } = this.deps;
    this.RequireActivePatient(input.patientId);
    if (!this.deps.doctors.Find(input.doctorId)) throw AppError.NotFound('Doctor not found');
    const startAt = ctx.clock.NowIso();
    const endAt = AddMinutesIso(startAt, DefaultSlotMinutes(this.deps));
    const today = TodayLocal(this.deps);
    const id = ctx.ids.NewId();
    const updated = ctx.WithTransaction((db) => {
      if (appointments.FindPatientOverlap(db, input.patientId, startAt, endAt)) {
        throw AppError.Conflict('PATIENT_CONFLICT', `${PATIENT_CONFLICT_MESSAGE} Check the existing appointment in instead.`);
      }
      const number = queue.Next(db, today);
      try {
        appointments.Insert(db, {
          id,
          patientId: input.patientId,
          doctorId: input.doctorId,
          startAt,
          endAt,
          type: 'walk_in',
          status: 'checked_in',
          reason: input.reason ?? null,
          queueDate: today,
          queueNumber: number,
          checkedInAt: startAt,
          rescheduledFromId: null,
          actorId: actor.userId ?? '',
          now: startAt,
        });
      } catch (error) {
        if (IsUniqueViolation(error)) throw AppError.Conflict('SLOT_CONFLICT', SLOT_CONFLICT_MESSAGE);
        throw error;
      }
      RecordAudit(this.deps, db, actor, {
        action: 'appointment.walk_in',
        entityId: id,
        summary: `patient=${input.patientId} doctor=${input.doctorId} queueNumber=${number}`,
      });
      return this.Load(id);
    });
    ctx.Publish('PatientCheckedIn', { appointmentId: id });
    return new AppointmentPresenter(this.deps, actor).ToDto(updated, true);
  }

  /** Queue entries (checked in, in consultation or finished) of a local date, in arrival order. */
  GetQueue(date: string | null, doctorId: string | null, actor: Actor): AppointmentDto[] {
    const { ctx, appointments } = this.deps;
    const rows = appointments.ListQueue(ctx.db, date ?? TodayLocal(this.deps), doctorId);
    RecordAudit(this.deps, ctx.db, actor, { action: 'queue.read', summary: `count=${rows.length}` });
    const presenter = new AppointmentPresenter(this.deps, actor);
    return rows.map((row) => presenter.ToDto(row, false));
  }
}
