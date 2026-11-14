import type { Db } from '../../../shared/db';
import type { AptDeps } from './apt-deps';
import {
  AddMinutesIso,
  DayBounds,
  LocalDateTime,
  ToLocalDate,
  ToLocalTime,
  ToMinutes,
  Weekday,
} from '../types/time-utils';
import type { ScheduleRuleRow, SlotDto } from '../types/appointment-types';

function Pad(value: number): string {
  return String(value).padStart(2, '0');
}

function MinutesToClock(total: number): string {
  return `${Pad(Math.floor(total / 60))}:${Pad(total % 60)}`;
}

/** Availability maths: weekly rules minus time off minus booked slots (BR-APT-01, BR-APT-04). */
export class SlotService {
  constructor(private readonly deps: AptDeps) {}

  /** Slot length of the rule that contains `startIso` as a grid-aligned slot start, or null when not bookable. */
  FindSlotMinutes(db: Db, doctorId: string, startIso: string): number | null {
    const start = new Date(startIso);
    if (start.getSeconds() !== 0 || start.getMilliseconds() !== 0) return null;
    const date = ToLocalDate(start);
    const minuteOfDay = ToMinutes(ToLocalTime(start));
    const rules = this.deps.schedules.ListRulesFor(db, doctorId, Weekday(date), date);
    const match = rules.find((rule) => this.FitsRule(rule, minuteOfDay));
    if (!match) return null;
    const endIso = AddMinutesIso(startIso, match.slotMinutes);
    const timeOff = this.deps.schedules.ListTimeOffOverlapping(db, doctorId, startIso, endIso);
    return timeOff.length > 0 ? null : match.slotMinutes;
  }

  private FitsRule(rule: ScheduleRuleRow, minuteOfDay: number): boolean {
    const offset = minuteOfDay - ToMinutes(rule.startTime);
    return (
      offset >= 0 && offset % rule.slotMinutes === 0 && minuteOfDay + rule.slotMinutes <= ToMinutes(rule.endTime)
    );
  }

  /** Free future slots of one doctor on a local date, in time order. */
  GetSlots(db: Db, doctorId: string, date: string): SlotDto[] {
    const rules = this.deps.schedules.ListRulesFor(db, doctorId, Weekday(date), date);
    const bounds = DayBounds(date);
    const busy = this.deps.appointments.ListActiveForDoctor(db, doctorId, bounds.startIso, bounds.endIso);
    const timeOff = this.deps.schedules.ListTimeOffOverlapping(db, doctorId, bounds.startIso, bounds.endIso);
    const nowIso = this.deps.ctx.clock.NowIso();
    const slots: SlotDto[] = [];
    for (const rule of rules) {
      for (
        let at = ToMinutes(rule.startTime);
        at + rule.slotMinutes <= ToMinutes(rule.endTime);
        at += rule.slotMinutes
      ) {
        const startAt = LocalDateTime(date, MinutesToClock(at)).toISOString();
        const endAt = AddMinutesIso(startAt, rule.slotMinutes);
        const taken = busy.some((row) => row.startAt < endAt && row.endAt > startAt);
        const off = timeOff.some((entry) => entry.startsAt < endAt && entry.endsAt > startAt);
        if (startAt > nowIso && !taken && !off) slots.push({ startAt, endAt });
      }
    }
    return slots.sort((left, right) => left.startAt.localeCompare(right.startAt));
  }
}
