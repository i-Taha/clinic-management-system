import { AppointmentRepository } from '../../../src/modules/appointments/repository/appointment-repository';
import { QueueCounterRepository } from '../../../src/modules/appointments/repository/queue-counter-repository';
import { ScheduleRepository } from '../../../src/modules/appointments/repository/schedule-repository';
import {
  AddMinutesIso,
  LocalDateTime,
  ToLocalDate,
} from '../../../src/modules/appointments/types/time-utils';
import type { AppointmentStatus } from '../../../src/modules/appointments/types/appointment-types';
import { WithTransaction, type Db } from '../../../src/shared/db';
import type { SeedContext, SeedStep } from '../seed-types';

const SLOT_MINUTES = 15;
const MS_PER_DAY = 86_400_000;
const SAMPLE_REASON = 'Sample visit reason (synthetic demo data)';

/** Weekly availability of the demo doctors: Mon-Fri, morning and afternoon blocks. PLACEHOLDER hours (CQ pending). */
const WEEKLY_BLOCKS = [
  { startTime: '09:00', endTime: '12:00' },
  { startTime: '13:00', endTime: '17:00' },
];

interface PlannedAppointment {
  dayOffset: number;
  time: string;
  status: AppointmentStatus;
}

/** Day offsets are counted in WEEKDAYS from the first weekday on or after today (negative = past). */
const PLAN: readonly PlannedAppointment[] = [
  { dayOffset: -2, time: '09:00', status: 'completed' },
  { dayOffset: -2, time: '09:15', status: 'no_show' },
  { dayOffset: -1, time: '10:00', status: 'completed' },
  { dayOffset: -1, time: '10:15', status: 'cancelled' },
  { dayOffset: 0, time: '09:00', status: 'checked_in' },
  { dayOffset: 0, time: '09:15', status: 'in_consultation' },
  { dayOffset: 0, time: '09:30', status: 'scheduled' },
  { dayOffset: 0, time: '10:00', status: 'scheduled' },
  { dayOffset: 1, time: '09:00', status: 'scheduled' },
  { dayOffset: 1, time: '09:30', status: 'scheduled' },
  { dayOffset: 1, time: '14:00', status: 'scheduled' },
  { dayOffset: 2, time: '10:00', status: 'scheduled' },
  { dayOffset: 2, time: '11:15', status: 'scheduled' },
  { dayOffset: 3, time: '09:45', status: 'scheduled' },
  { dayOffset: 3, time: '15:30', status: 'scheduled' },
];

function IsWeekday(date: Date): boolean {
  return date.getDay() !== 0 && date.getDay() !== 6;
}

/** First weekday on or after `from`, then `offset` weekdays forward/backward from it. */
function WeekdayDate(from: Date, offset: number): string {
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  while (!IsWeekday(cursor)) cursor.setDate(cursor.getDate() + 1);
  const step = offset < 0 ? -1 : 1;
  for (let moved = 0; moved < Math.abs(offset); ) {
    cursor.setDate(cursor.getDate() + step);
    if (IsWeekday(cursor)) moved += 1;
  }
  return ToLocalDate(cursor);
}

function FindDoctorIds(db: Db): string[] {
  return (db.prepare("SELECT sp.id AS id FROM staff_profiles sp JOIN users u ON u.id = sp.user_id WHERE sp.is_doctor = 1 AND u.role_id <> 'showcase' ORDER BY sp.id").all() as Array<{ id: string }>).map(
    (row) => row.id,
  );
}

function SeedSchedules(ctx: SeedContext, doctorIds: string[], actorNow: string): number {
  const schedules = new ScheduleRepository();
  const effectiveFrom = ToLocalDate(new Date(ctx.clock.Now().getTime() - 30 * MS_PER_DAY));
  let inserted = 0;
  for (const doctorId of doctorIds) {
    if (schedules.ListRules(ctx.db, doctorId).length > 0) continue;
    for (const weekday of [1, 2, 3, 4, 5]) {
      for (const block of WEEKLY_BLOCKS) {
        schedules.InsertRule(ctx.db, {
          id: ctx.ids.NewId(),
          doctorId,
          weekday,
          ...block,
          slotMinutes: SLOT_MINUTES,
          effectiveFrom,
          effectiveTo: null,
          now: actorNow,
        });
        inserted += 1;
      }
    }
  }
  return inserted;
}

function PickActorId(db: Db): string | null {
  const row =
    (db.prepare("SELECT id FROM users WHERE role_id = 'receptionist' ORDER BY username LIMIT 1").get() as
      | { id: string }
      | undefined) ?? (db.prepare('SELECT id FROM users ORDER BY username LIMIT 1').get() as { id: string } | undefined);
  return row?.id ?? null;
}

function FindPatientIds(db: Db): string[] {
  const table = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'patients'").get();
  if (!table) return [];
  return (db.prepare('SELECT id FROM patients WHERE is_active = 1 ORDER BY mrn LIMIT 30').all() as Array<{ id: string }>).map(
    (row) => row.id,
  );
}

function SeedAppointments(ctx: SeedContext, doctorIds: string[], patientIds: string[], actorId: string): number {
  const existing = ctx.db.prepare('SELECT COUNT(*) AS n FROM appointments').get() as { n: number };
  if (existing.n > 0) return 0;
  const appointments = new AppointmentRepository(ctx.cipher);
  const queue = new QueueCounterRepository();
  const now = ctx.clock.NowIso();
  WithTransaction(ctx.db, (db) => {
    PLAN.forEach((item, index) => {
      const date = WeekdayDate(ctx.clock.Now(), item.dayOffset);
      const startAt = LocalDateTime(date, item.time).toISOString();
      const id = ctx.ids.NewId();
      appointments.Insert(db, {
        id,
        patientId: patientIds[index % patientIds.length] as string,
        doctorId: doctorIds[index % doctorIds.length] as string,
        startAt,
        endAt: AddMinutesIso(startAt, SLOT_MINUTES),
        type: 'scheduled',
        status: 'scheduled',
        reason: SAMPLE_REASON,
        queueDate: null,
        queueNumber: null,
        checkedInAt: null,
        rescheduledFromId: null,
        actorId,
        now,
      });
      ApplyStatus(db, appointments, queue, { id, status: item.status, date, now, actorId });
    });
  });
  return PLAN.length;
}

interface StatusPlan {
  id: string;
  status: AppointmentStatus;
  date: string;
  now: string;
  actorId: string;
}

function ApplyStatus(db: Db, appointments: AppointmentRepository, queue: QueueCounterRepository, plan: StatusPlan): void {
  if (plan.status === 'scheduled') return;
  if (plan.status === 'cancelled') {
    appointments.MarkCancelled(db, plan.id, 'Sample cancellation (synthetic demo data)', plan.now, plan.actorId);
    return;
  }
  const needsQueue = plan.status === 'checked_in' || plan.status === 'in_consultation' || plan.status === 'completed';
  if (needsQueue) appointments.MarkCheckedIn(db, plan.id, plan.date, queue.Next(db, plan.date), plan.now, plan.actorId);
  if (plan.status !== 'checked_in') {
    appointments.UpdateStatus(db, { id: plan.id, status: plan.status, now: plan.now, actorId: plan.actorId });
  }
}

/**
 * APT seed: weekly schedules for the seeded doctors and ~15 synthetic appointments for the seeded PAT patients.
 * Runs after PAT (order 30); skips the appointments (with a warning) when no patients exist. Idempotent.
 */
export const aptSeedStep: SeedStep = {
  name: 'apt-seed',
  order: 40,
  Run(ctx) {
    const doctorIds = FindDoctorIds(ctx.db);
    const actorId = PickActorId(ctx.db);
    if (doctorIds.length === 0 || !actorId) {
      ctx.logger.Warn('apt-seed skipped: no doctors exist yet (run the AUT seed first)');
      return;
    }
    const schedules = WithTransaction(ctx.db, () => SeedSchedules(ctx, doctorIds, ctx.clock.NowIso()));
    const patientIds = FindPatientIds(ctx.db);
    if (patientIds.length === 0) {
      ctx.logger.Warn('apt-seed: no patients found, appointments skipped (run the PAT seed first)');
      ctx.logger.Info('APT seed complete', { scheduleBlocks: schedules, appointments: 0 });
      return;
    }
    const appointments = SeedAppointments(ctx, doctorIds, patientIds, actorId);
    ctx.logger.Info('APT seed complete', { scheduleBlocks: schedules, appointments });
  },
};
