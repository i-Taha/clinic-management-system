import type { Db } from '../../../shared/db';
import { AppError } from '../../../shared/http';
import {
  CancelCutoffMinutes,
  IsUniqueViolation,
  NoShowGraceMinutes,
  RecordAudit,
  type AptDeps,
} from './apt-deps';
import { AppointmentPresenter } from './appointment-presenter';
import { AppointmentStatusMachine } from './appointment-status-machine';
import { ConflictService, SLOT_CONFLICT_MESSAGE } from './conflict-service';
import type { SlotService } from './slot-service';
import { AddMinutesIso, DayBounds, MinutesBetween, NormalizeIso } from '../types/time-utils';
import type { Actor, AppointmentDto, AppointmentRow } from '../types/appointment-types';

export interface BookInput {
  patientId: string;
  doctorId: string;
  startAt: string;
  reason?: string | null;
}

export interface ListInput {
  date?: string;
  from?: string;
  to?: string;
  doctorId?: string;
  patientId?: string;
  status?: AppointmentRow['status'];
  page: number;
  pageSize: number;
}

export interface AppointmentPage {
  rows: AppointmentDto[];
  total: number;
  hasMore: boolean;
}

export const RESCHEDULED_REASON = 'Rescheduled';

/** US-APT-002/003/004/006: book, reschedule, cancel, no-show and reads. Business rules live here only. */
export class AppointmentService {
  constructor(
    private readonly deps: AptDeps,
    private readonly slots: SlotService,
    private readonly conflicts: ConflictService,
  ) {}

  private Load(id: string): AppointmentRow {
    const row = this.deps.appointments.FindById(this.deps.ctx.db, id);
    if (!row) throw AppError.NotFound('Appointment not found');
    return row;
  }

  /** BR-APT-08: unknown patient is a 404, deactivated patient a business-rule failure. */
  private RequireBookablePatient(patientId: string): void {
    if (!this.deps.patients.Exists(patientId)) throw AppError.NotFound('Patient not found');
    if (!this.deps.patients.IsActive(patientId)) {
      throw AppError.BusinessRule('BR-APT-08', 'Only active patients can be booked. This patient is deactivated.');
    }
  }

  private RequireDoctor(doctorId: string): void {
    if (!this.deps.doctors.Find(doctorId)) throw AppError.NotFound('Doctor not found');
  }

  /** BR-APT-04: future time inside the doctor's availability; returns the slot length of the matching rule. */
  private RequireBookableSlot(db: Db, doctorId: string, startAt: string): number {
    if (startAt <= this.deps.ctx.clock.NowIso()) {
      throw AppError.BusinessRule('BR-APT-04', 'Appointments can only be booked in the future.');
    }
    const slotMinutes = this.slots.FindSlotMinutes(db, doctorId, startAt);
    if (slotMinutes === null) {
      throw AppError.BusinessRule(
        'BR-APT-04',
        'The doctor is not available at this time. Choose a free slot within the doctor schedule.',
      );
    }
    return slotMinutes;
  }

  private InsertChecked(
    db: Db,
    input: BookInput & { id: string; endAt: string; rescheduledFromId: string | null },
    actor: Actor,
  ): void {
    this.conflicts.CheckConflicts(db, input);
    try {
      this.deps.appointments.Insert(db, {
        id: input.id,
        patientId: input.patientId,
        doctorId: input.doctorId,
        startAt: input.startAt,
        endAt: input.endAt,
        type: 'scheduled',
        status: 'scheduled',
        reason: input.reason ?? null,
        queueDate: null,
        queueNumber: null,
        checkedInAt: null,
        rescheduledFromId: input.rescheduledFromId,
        actorId: actor.userId ?? '',
        now: this.deps.ctx.clock.NowIso(),
      });
    } catch (error) {
      if (IsUniqueViolation(error)) throw AppError.Conflict('SLOT_CONFLICT', SLOT_CONFLICT_MESSAGE);
      throw error;
    }
  }

  Book(input: BookInput, actor: Actor): AppointmentDto {
    const { ctx } = this.deps;
    this.RequireBookablePatient(input.patientId);
    this.RequireDoctor(input.doctorId);
    const startAt = NormalizeIso(input.startAt);
    const id = ctx.ids.NewId();
    const row = ctx.WithTransaction((db) => {
      const slotMinutes = this.RequireBookableSlot(db, input.doctorId, startAt);
      this.InsertChecked(
        db,
        { ...input, id, startAt, endAt: AddMinutesIso(startAt, slotMinutes), rescheduledFromId: null },
        actor,
      );
      RecordAudit(this.deps, db, actor, {
        action: 'appointment.booked',
        entityId: id,
        summary: `patient=${input.patientId} doctor=${input.doctorId}`,
      });
      return this.Load(id);
    });
    ctx.Publish('AppointmentBooked', { appointmentId: id, patientId: input.patientId, doctorId: input.doctorId });
    return new AppointmentPresenter(this.deps, actor).ToDto(row, true);
  }

  /** The old appointment is cancelled (reason "Rescheduled") and a new linked one created, in one transaction. */
  Reschedule(id: string, input: { startAt: string; doctorId?: string }, actor: Actor): AppointmentDto {
    const { ctx, appointments } = this.deps;
    const previous = this.Load(id);
    if (previous.status !== 'scheduled') {
      throw AppError.BusinessRule('BR-APT-06', 'Only a Scheduled appointment can be rescheduled.');
    }
    this.RequireBookablePatient(previous.patientId);
    const doctorId = input.doctorId ?? previous.doctorId;
    this.RequireDoctor(doctorId);
    const startAt = NormalizeIso(input.startAt);
    const newId = ctx.ids.NewId();
    const row = ctx.WithTransaction((db) => {
      const slotMinutes = this.RequireBookableSlot(db, doctorId, startAt);
      const now = ctx.clock.NowIso();
      const reason = appointments.DecryptReason(previous);
      appointments.MarkCancelled(db, id, RESCHEDULED_REASON, now, actor.userId ?? '');
      this.InsertChecked(
        db,
        {
          id: newId,
          patientId: previous.patientId,
          doctorId,
          startAt,
          endAt: AddMinutesIso(startAt, slotMinutes),
          reason,
          rescheduledFromId: id,
        },
        actor,
      );
      RecordAudit(this.deps, db, actor, {
        action: 'appointment.rescheduled',
        entityId: newId,
        summary: `from=${id} doctor=${doctorId}`,
      });
      return this.Load(newId);
    });
    ctx.Publish('AppointmentRescheduled', { appointmentId: newId, previousAppointmentId: id });
    return new AppointmentPresenter(this.deps, actor).ToDto(row, true);
  }

  Cancel(id: string, reason: string, actor: Actor): AppointmentDto {
    const { ctx, appointments } = this.deps;
    const trimmed = reason.trim();
    if (trimmed === '') {
      throw AppError.Validation('A cancellation reason is required', { reason: ['A cancellation reason is required'] });
    }
    const row = this.Load(id);
    AppointmentStatusMachine.Assert(row.status, 'cancelled');
    this.RequireOutsideCutoff(row);
    const updated = ctx.WithTransaction((db) => {
      appointments.MarkCancelled(db, id, trimmed, ctx.clock.NowIso(), actor.userId ?? '');
      RecordAudit(this.deps, db, actor, { action: 'appointment.cancelled', entityId: id, reason: trimmed });
      return this.Load(id);
    });
    ctx.Publish('AppointmentCancelled', { appointmentId: id });
    return new AppointmentPresenter(this.deps, actor).ToDto(updated, true);
  }

  /** Cut-off is an open question (CQ pending): 0 minutes = disabled, which is the default. */
  private RequireOutsideCutoff(row: AppointmentRow): void {
    const cutoff = CancelCutoffMinutes(this.deps);
    if (cutoff > 0 && MinutesBetween(this.deps.ctx.clock.NowIso(), row.startAt) < cutoff) {
      throw AppError.BusinessRule(
        'BR-APT-05',
        `Appointments cannot be cancelled less than ${cutoff} minutes before the start time.`,
      );
    }
  }

  /** BR-APT-07: only once the start time (plus the configurable grace, default 0) has passed. */
  MarkNoShow(id: string, actor: Actor): AppointmentDto {
    const { ctx, appointments } = this.deps;
    const row = this.Load(id);
    AppointmentStatusMachine.Assert(row.status, 'no_show');
    const earliest = AddMinutesIso(row.startAt, NoShowGraceMinutes(this.deps));
    if (ctx.clock.NowIso() < earliest) {
      throw AppError.BusinessRule('BR-APT-07', 'A no-show can only be recorded after the appointment start time.');
    }
    const updated = ctx.WithTransaction((db) => {
      appointments.UpdateStatus(db, { id, status: 'no_show', now: ctx.clock.NowIso(), actorId: actor.userId });
      RecordAudit(this.deps, db, actor, { action: 'appointment.no_show', entityId: id });
      return this.Load(id);
    });
    return new AppointmentPresenter(this.deps, actor).ToDto(updated, false);
  }

  Get(id: string, actor: Actor): AppointmentDto {
    const row = this.Load(id);
    const { ctx } = this.deps;
    RecordAudit(this.deps, ctx.db, actor, { action: 'appointment.read', entityId: id });
    return new AppointmentPresenter(this.deps, actor).ToDto(row, true);
  }

  /** One page of the list: only the rows of the requested page are read, decrypted and presented. */
  List(input: ListInput, actor: Actor): AppointmentPage {
    const { ctx, appointments } = this.deps;
    const filter = {
      ...this.RangeOf(input),
      doctorId: input.doctorId,
      patientId: input.patientId,
      status: input.status,
    };
    const offset = (input.page - 1) * input.pageSize;
    const total = appointments.Count(ctx.db, filter);
    const rows = appointments.List(ctx.db, filter, input.pageSize, offset);
    RecordAudit(this.deps, ctx.db, actor, {
      action: 'appointment.list',
      summary: `count=${rows.length} total=${total} page=${input.page}`,
    });
    const presenter = new AppointmentPresenter(this.deps, actor);
    return { rows: rows.map((row) => presenter.ToDto(row, false)), total, hasMore: offset + rows.length < total };
  }

  private RangeOf(input: ListInput): { fromIso?: string; toIso?: string } {
    if (input.date) {
      const bounds = DayBounds(input.date);
      return { fromIso: bounds.startIso, toIso: bounds.endIso };
    }
    return {
      fromIso: input.from ? DayBounds(input.from).startIso : undefined,
      toIso: input.to ? DayBounds(input.to).endIso : undefined,
    };
  }
}
