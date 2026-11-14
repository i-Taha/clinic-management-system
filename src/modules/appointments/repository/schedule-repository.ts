import type { Db } from '../../../shared/db';
import type { ScheduleRuleRow, TimeOffRow } from '../types/appointment-types';

const RULE_COLUMNS = `id, doctor_id AS doctorId, weekday, start_time AS startTime, end_time AS endTime,
  slot_minutes AS slotMinutes, is_active AS isActive, effective_from AS effectiveFrom, effective_to AS effectiveTo`;
const TIME_OFF_COLUMNS = `id, doctor_id AS doctorId, starts_at AS startsAt, ends_at AS endsAt, reason,
  created_by AS createdBy, created_at AS createdAt`;

export interface NewRule {
  id: string;
  doctorId: string;
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  now: string;
}

export interface NewTimeOff {
  id: string;
  doctorId: string;
  startsAt: string;
  endsAt: string;
  reason: string | null;
  createdBy: string;
  now: string;
}

/** SQL for doctor_schedules and doctor_time_off. Doctor ids are staff profile ids. */
export class ScheduleRepository {
  ListRules(db: Db, doctorId: string): ScheduleRuleRow[] {
    return db
      .prepare(
        `SELECT ${RULE_COLUMNS} FROM doctor_schedules WHERE doctor_id = ? AND is_active = 1
         ORDER BY weekday, start_time, effective_from`,
      )
      .all(doctorId) as ScheduleRuleRow[];
  }

  /** Active rules for one weekday that are in effect on `date` (YYYY-MM-DD). */
  ListRulesFor(db: Db, doctorId: string, weekday: number, date: string): ScheduleRuleRow[] {
    return db
      .prepare(
        `SELECT ${RULE_COLUMNS} FROM doctor_schedules
         WHERE doctor_id = ? AND weekday = ? AND is_active = 1 AND effective_from <= ?
           AND (effective_to IS NULL OR effective_to >= ?)
         ORDER BY start_time`,
      )
      .all(doctorId, weekday, date, date) as ScheduleRuleRow[];
  }

  DeleteRules(db: Db, doctorId: string): void {
    db.prepare('DELETE FROM doctor_schedules WHERE doctor_id = ?').run(doctorId);
  }

  InsertRule(db: Db, rule: NewRule): void {
    db.prepare(
      `INSERT INTO doctor_schedules (id, doctor_id, weekday, start_time, end_time, slot_minutes, is_active,
         effective_from, effective_to, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    ).run(
      rule.id,
      rule.doctorId,
      rule.weekday,
      rule.startTime,
      rule.endTime,
      rule.slotMinutes,
      rule.effectiveFrom,
      rule.effectiveTo,
      rule.now,
    );
  }

  ListTimeOff(db: Db, doctorId: string, fromIso: string | null): TimeOffRow[] {
    return db
      .prepare(
        `SELECT ${TIME_OFF_COLUMNS} FROM doctor_time_off
         WHERE doctor_id = ? AND (? IS NULL OR ends_at > ?) ORDER BY starts_at`,
      )
      .all(doctorId, fromIso, fromIso) as TimeOffRow[];
  }

  FindTimeOff(db: Db, doctorId: string, timeOffId: string): TimeOffRow | undefined {
    return db
      .prepare(`SELECT ${TIME_OFF_COLUMNS} FROM doctor_time_off WHERE id = ? AND doctor_id = ?`)
      .get(timeOffId, doctorId) as TimeOffRow | undefined;
  }

  /** Time off overlapping [startIso, endIso). */
  ListTimeOffOverlapping(db: Db, doctorId: string, startIso: string, endIso: string): TimeOffRow[] {
    return db
      .prepare(
        `SELECT ${TIME_OFF_COLUMNS} FROM doctor_time_off
         WHERE doctor_id = ? AND starts_at < ? AND ends_at > ? ORDER BY starts_at`,
      )
      .all(doctorId, endIso, startIso) as TimeOffRow[];
  }

  InsertTimeOff(db: Db, entry: NewTimeOff): void {
    db.prepare(
      `INSERT INTO doctor_time_off (id, doctor_id, starts_at, ends_at, reason, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(entry.id, entry.doctorId, entry.startsAt, entry.endsAt, entry.reason, entry.createdBy, entry.now);
  }

  DeleteTimeOff(db: Db, timeOffId: string): void {
    db.prepare('DELETE FROM doctor_time_off WHERE id = ?').run(timeOffId);
  }
}
