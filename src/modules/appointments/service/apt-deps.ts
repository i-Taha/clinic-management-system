import type { Db } from '../../../shared/db';
import type { ModuleContext } from '../../../shared/module-api';
import type { AppointmentRepository } from '../repository/appointment-repository';
import type { QueueCounterRepository } from '../repository/queue-counter-repository';
import type { ScheduleRepository } from '../repository/schedule-repository';
import type { Actor, DoctorDirectoryPort, PatientDirectoryPort } from '../types/appointment-types';
import { ToLocalDate } from '../types/time-utils';

/** Defaults used when SET is unavailable or holds an invalid value. BR-APT-01 (ASSUMPTION A22): 15 minutes. */
export const DEFAULT_SLOT_MINUTES = 15;
export const DEFAULT_NO_SHOW_GRACE_MINUTES = 0;
/** CQ pending: cancellation cut-off is not decided; 0 disables it. */
export const DEFAULT_CANCEL_CUTOFF_MINUTES = 0;

export interface AptDeps {
  ctx: ModuleContext;
  appointments: AppointmentRepository;
  schedules: ScheduleRepository;
  queue: QueueCounterRepository;
  patients: PatientDirectoryPort;
  doctors: DoctorDirectoryPort;
}

export interface AuditDetails {
  action: string;
  entityType?: string;
  entityId?: string | null;
  summary?: string;
  reason?: string | null;
}

/** Writes an audit row (inside the caller's transaction when `db` is the transaction handle). IDs and field names only (G-06). */
export function RecordAudit(deps: AptDeps, db: Db, actor: Actor, details: AuditDetails): void {
  deps.ctx.ports.audit.Record(
    {
      action: details.action,
      entityType: details.entityType ?? 'appointment',
      entityId: details.entityId ?? null,
      outcome: 'success',
      summary: details.summary ?? null,
      reason: details.reason ?? null,
      userId: actor.userId,
      username: actor.username,
      roleId: actor.roleId,
      sourceIp: actor.sourceIp,
    },
    db,
  );
}

function ReadSettingInt(deps: AptDeps, key: string, fallback: number, min: number, max: number): number {
  try {
    const value = Number(deps.ctx.ports.settings.GetSettingOr(key, fallback));
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  } catch {
    return fallback;
  }
}

export function DefaultSlotMinutes(deps: AptDeps): number {
  return ReadSettingInt(deps, 'appointments.defaultSlotMinutes', DEFAULT_SLOT_MINUTES, 5, 120);
}

export function NoShowGraceMinutes(deps: AptDeps): number {
  return ReadSettingInt(deps, 'appointments.noShowGraceMinutes', DEFAULT_NO_SHOW_GRACE_MINUTES, 0, 240);
}

export function CancelCutoffMinutes(deps: AptDeps): number {
  return ReadSettingInt(deps, 'appointments.cancellationCutoffMinutes', DEFAULT_CANCEL_CUTOFF_MINUTES, 0, 10_080);
}

export function TodayLocal(deps: AptDeps): string {
  return ToLocalDate(deps.ctx.clock.Now());
}

/** SQLite unique-index violations surface here as the slot conflict the API promises (BR-APT-02). */
export function IsUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE'
  );
}
