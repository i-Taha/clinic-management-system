import { AppError } from '../../../shared/http';
import { RecordAudit, type AptDeps } from './apt-deps';
import { AppointmentStatusMachine } from './appointment-status-machine';
import { ToSummary } from './appointment-presenter';
import { DayBounds } from '../types/time-utils';
import {
  SYSTEM_ACTOR,
  type Actor,
  type AppointmentRow,
  type AppointmentStatus,
  type AppointmentSummary,
} from '../types/appointment-types';

/** Status moves driven by other modules (VIS) and read access for them. Public interface backing (component-design M3). */
export class AppointmentStatusService {
  constructor(private readonly deps: AptDeps) {}

  /** PHI-free lookup for other modules. Not audited: ids only, no patient data. */
  GetSummary(id: string): AppointmentSummary | null {
    const row = this.deps.appointments.FindById(this.deps.ctx.db, id);
    return row ? ToSummary(row) : null;
  }

  ListDoctorDay(doctorId: string, date: string): AppointmentSummary[] {
    const bounds = DayBounds(date);
    return this.deps.appointments
      .List(this.deps.ctx.db, { doctorId, fromIso: bounds.startIso, toIso: bounds.endIso }, 500)
      .map(ToSummary);
  }

  /** Moves the appointment to `target` (BR-APT-06). A repeat call for the status it already has is a no-op. */
  Transition(id: string, target: AppointmentStatus, actor: Actor): AppointmentRow {
    const { ctx, appointments } = this.deps;
    const row = appointments.FindById(ctx.db, id);
    if (!row) throw AppError.NotFound('Appointment not found');
    if (row.status === target) return row;
    AppointmentStatusMachine.Assert(row.status, target);
    return ctx.WithTransaction((db) => {
      appointments.UpdateStatus(db, { id, status: target, now: ctx.clock.NowIso(), actorId: actor.userId });
      RecordAudit(this.deps, db, actor, {
        action: 'appointment.status_changed',
        entityId: id,
        summary: `${row.status}->${target}`,
      });
      return appointments.FindById(db, id) as AppointmentRow;
    });
  }

  MarkInConsultation(id: string, actorUserId?: string): AppointmentSummary {
    return ToSummary(this.Transition(id, 'in_consultation', this.ActorFor(actorUserId)));
  }

  MarkCompleted(id: string, actorUserId?: string): AppointmentSummary {
    return ToSummary(this.Transition(id, 'completed', this.ActorFor(actorUserId)));
  }

  private ActorFor(userId?: string): Actor {
    return userId ? { ...SYSTEM_ACTOR, userId, username: null } : SYSTEM_ACTOR;
  }
}
