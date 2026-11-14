import { AppError, type FieldErrors } from '../../../shared/http';
import { DefaultSlotMinutes, RecordAudit, TodayLocal, type AptDeps } from './apt-deps';
import type { SlotService } from './slot-service';
import { LocalDateTime, NormalizeIso, ToMinutes } from '../types/time-utils';
import type { Actor, ScheduleRuleDto, ScheduleRuleRow, SlotDto, TimeOffRow } from '../types/appointment-types';
import type { ScheduleRuleInput } from '../validation/schedule-schemas';

interface NormalizedRule {
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface TimeOffDto {
  id: string;
  doctorId: string;
  startsAt: string;
  endsAt: string;
  reason: string | null;
  createdAt: string;
  /** Existing active appointments inside the block (they are NOT cancelled automatically). */
  affectedAppointments?: number;
}

const OPEN_END = '9999-12-31';

function ToRuleDto(row: ScheduleRuleRow): ScheduleRuleDto {
  return {
    id: row.id,
    weekday: row.weekday,
    startTime: row.startTime,
    endTime: row.endTime,
    slotMinutes: row.slotMinutes,
    effectiveFrom: row.effectiveFrom,
    effectiveTo: row.effectiveTo,
  };
}

function ToTimeOffDto(row: TimeOffRow): TimeOffDto {
  return {
    id: row.id,
    doctorId: row.doctorId,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    reason: row.reason,
    createdAt: row.createdAt,
  };
}

function DatesOverlap(left: NormalizedRule, right: NormalizedRule): boolean {
  return left.effectiveFrom <= (right.effectiveTo ?? OPEN_END) && right.effectiveFrom <= (left.effectiveTo ?? OPEN_END);
}

function TimesOverlap(left: NormalizedRule, right: NormalizedRule): boolean {
  return ToMinutes(left.startTime) < ToMinutes(right.endTime) && ToMinutes(right.startTime) < ToMinutes(left.endTime);
}

function AddError(errors: FieldErrors, key: string, message: string): void {
  (errors[key] ??= []).push(message);
}

/** US-APT-001: weekly availability rules, time off and slot listing. Writes need schedules.manage (Admin). */
export class ScheduleService {
  constructor(
    private readonly deps: AptDeps,
    private readonly slots: SlotService,
  ) {}

  private RequireDoctor(doctorId: string): void {
    if (!this.deps.doctors.Find(doctorId)) throw AppError.NotFound('Doctor not found');
  }

  GetSchedule(doctorId: string): ScheduleRuleDto[] {
    this.RequireDoctor(doctorId);
    return this.deps.schedules.ListRules(this.deps.ctx.db, doctorId).map(ToRuleDto);
  }

  private NormalizeOne(input: ScheduleRuleInput, index: number, errors: FieldErrors): NormalizedRule {
    const rule: NormalizedRule = {
      weekday: input.weekday,
      startTime: input.startTime,
      endTime: input.endTime,
      slotMinutes: input.slotMinutes ?? DefaultSlotMinutes(this.deps),
      effectiveFrom: input.effectiveFrom ?? TodayLocal(this.deps),
      effectiveTo: input.effectiveTo ?? null,
    };
    const length = ToMinutes(rule.endTime) - ToMinutes(rule.startTime);
    if (length <= 0) AddError(errors, `rules.${index}.endTime`, 'End time must be after the start time');
    else if (length < rule.slotMinutes) AddError(errors, `rules.${index}.endTime`, 'The block must be at least one slot long');
    if (rule.effectiveTo !== null && rule.effectiveTo < rule.effectiveFrom) {
      AddError(errors, `rules.${index}.effectiveTo`, 'Effective-to date must not be before effective-from');
    }
    return rule;
  }

  /** Validates range and overlap; returns normalized rules or throws a 400 with per-rule field errors. */
  private Normalize(inputs: ScheduleRuleInput[]): NormalizedRule[] {
    const errors: FieldErrors = {};
    const rules = inputs.map((input, index) => this.NormalizeOne(input, index, errors));
    rules.forEach((rule, index) => {
      const clash = rules
        .slice(0, index)
        .some((other) => other.weekday === rule.weekday && TimesOverlap(other, rule) && DatesOverlap(other, rule));
      if (clash) AddError(errors, `rules.${index}.startTime`, 'This block overlaps another availability block');
    });
    if (Object.keys(errors).length > 0) throw AppError.Validation('The schedule is not valid', errors);
    return rules;
  }

  /** Replaces the doctor's weekly rules. Existing appointments are never touched. */
  SetSchedule(doctorId: string, inputs: ScheduleRuleInput[], actor: Actor): ScheduleRuleDto[] {
    this.RequireDoctor(doctorId);
    const rules = this.Normalize(inputs);
    const { ctx, schedules } = this.deps;
    const now = ctx.clock.NowIso();
    return ctx.WithTransaction((db) => {
      schedules.DeleteRules(db, doctorId);
      for (const rule of rules) schedules.InsertRule(db, { id: ctx.ids.NewId(), doctorId, now, ...rule });
      RecordAudit(this.deps, db, actor, {
        action: 'schedule.updated',
        entityType: 'doctor_schedule',
        entityId: doctorId,
        summary: `rules=${rules.length}`,
      });
      return schedules.ListRules(db, doctorId).map(ToRuleDto);
    });
  }

  ListTimeOff(doctorId: string, fromDate: string | null): TimeOffDto[] {
    this.RequireDoctor(doctorId);
    const fromIso = fromDate ? LocalDateTime(fromDate, '00:00').toISOString() : null;
    return this.deps.schedules.ListTimeOff(this.deps.ctx.db, doctorId, fromIso).map(ToTimeOffDto);
  }

  AddTimeOff(
    doctorId: string,
    input: { startsAt: string; endsAt: string; reason?: string | null },
    actor: Actor,
  ): TimeOffDto {
    this.RequireDoctor(doctorId);
    const startsAt = NormalizeIso(input.startsAt);
    const endsAt = NormalizeIso(input.endsAt);
    if (startsAt >= endsAt) {
      throw AppError.Validation('The time off is not valid', { endsAt: ['End must be after the start'] });
    }
    const { ctx, schedules, appointments } = this.deps;
    const id = ctx.ids.NewId();
    return ctx.WithTransaction((db) => {
      schedules.InsertTimeOff(db, {
        id,
        doctorId,
        startsAt,
        endsAt,
        reason: input.reason ?? null,
        createdBy: actor.userId ?? '',
        now: ctx.clock.NowIso(),
      });
      RecordAudit(this.deps, db, actor, {
        action: 'schedule.time_off_added',
        entityType: 'doctor_time_off',
        entityId: id,
        summary: `doctor=${doctorId}`,
      });
      const row = schedules.FindTimeOff(db, doctorId, id) as TimeOffRow;
      const affected = appointments.ListActiveForDoctor(db, doctorId, startsAt, endsAt).length;
      return { ...ToTimeOffDto(row), affectedAppointments: affected };
    });
  }

  RemoveTimeOff(doctorId: string, timeOffId: string, actor: Actor): void {
    this.RequireDoctor(doctorId);
    const { ctx, schedules } = this.deps;
    ctx.WithTransaction((db) => {
      if (!schedules.FindTimeOff(db, doctorId, timeOffId)) throw AppError.NotFound('Time off not found');
      schedules.DeleteTimeOff(db, timeOffId);
      RecordAudit(this.deps, db, actor, {
        action: 'schedule.time_off_removed',
        entityType: 'doctor_time_off',
        entityId: timeOffId,
        summary: `doctor=${doctorId}`,
      });
    });
  }

  GetSlots(doctorId: string, date: string): SlotDto[] {
    this.RequireDoctor(doctorId);
    return this.slots.GetSlots(this.deps.ctx.db, doctorId, date);
  }
}
