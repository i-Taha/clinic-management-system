import type { SessionContext } from '../../../shared/contracts';
import { AppError, ErrorCode } from '../../../shared/http';
import type { BreakGlassRepository } from '../repository/break-glass-repository';
import type {
  AuthDeps,
  BreakGlassDto,
  BreakGlassRecord,
  RequestMeta,
  ReviewOutcome,
} from '../types/auth-types';
import { ToBreakGlassDto } from './user-mapper';

export const BREAK_GLASS_FLAG = 'security.breakGlassEnabled';
export const BREAK_GLASS_MINUTES_KEY = 'security.breakGlassMinutes';
const DEFAULT_WINDOW_MINUTES = 30;
const MIN_REASON_LENGTH = 15;
const MINUTE_MS = 60_000;

function IsForeignKeyViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'SQLITE_CONSTRAINT_FOREIGNKEY';
}

/**
 * Break-glass emergency access (US-AUT-006, BR-AUT-08). CQ-018 (what it may override) is open, so the feature is OFF
 * unless the setting `security.breakGlassEnabled` is true. When off, starting is refused (and audited); reviewing
 * historic events stays possible.
 */
export class BreakGlassService {
  constructor(
    private readonly deps: AuthDeps,
    private readonly repository: BreakGlassRepository,
  ) {}

  IsEnabled(): boolean {
    try {
      const value: unknown = this.deps.settings.GetSettingOr(BREAK_GLASS_FLAG, false);
      return value === true || value === 'true';
    } catch {
      return false;
    }
  }

  WindowMinutes(): number {
    try {
      const value = Number(this.deps.settings.GetSettingOr(BREAK_GLASS_MINUTES_KEY, DEFAULT_WINDOW_MINUTES));
      return Number.isFinite(value) && value >= 1 && value <= 240
        ? Math.trunc(value)
        : DEFAULT_WINDOW_MINUTES;
    } catch {
      return DEFAULT_WINDOW_MINUTES;
    }
  }

  /** Active grant of a user for the session context (null when disabled, ended or past the time box). */
  GetActiveGrant(userId: string): SessionContext['breakGlass'] {
    if (!this.IsEnabled()) return null;
    const windowMs = this.WindowMinutes() * MINUTE_MS;
    const nowMs = this.deps.clock.Now().getTime();
    const record = this.repository.FindActiveForUser(userId, new Date(nowMs - windowMs).toISOString());
    if (!record) return null;
    return {
      breakGlassId: record.id,
      patientId: record.patientId,
      expiresAt: new Date(Date.parse(record.startedAt) + windowMs).toISOString(),
    };
  }

  /** True when `userId` holds an active grant for `patientId` (used by clinical modules through the public interface). */
  HasActiveGrant(userId: string, patientId: string): boolean {
    return this.GetActiveGrant(userId)?.patientId === patientId;
  }

  Begin(actor: SessionContext, patientId: string, reason: string, meta: RequestMeta): BreakGlassDto {
    if (!this.IsEnabled()) {
      this.deps.audit.Record({
        ...this.Actor(actor, meta),
        action: 'breakglass.denied',
        outcome: 'denied',
        entityType: 'break_glass',
        summary: 'break-glass is disabled (CQ-018 open)',
      });
      throw new AppError(403, 'BREAK_GLASS_DISABLED', 'Emergency access is not enabled for this clinic.');
    }
    const trimmed = reason.trim();
    if (trimmed.length < MIN_REASON_LENGTH) {
      throw AppError.Validation('Validation failed', {
        reason: [`A reason of at least ${MIN_REASON_LENGTH} characters is required`],
      });
    }
    const id = this.deps.ids.NewId();
    const now = this.deps.clock.NowIso();
    try {
      this.deps.WithTransaction((db) => {
        for (const open of this.repository.ListOpenForUser(actor.userId)) {
          this.repository.End(open.id, now);
          this.deps.audit.Record(
            {
              ...this.Actor(actor, meta),
              action: 'breakglass.ended',
              outcome: 'success',
              entityType: 'break_glass',
              entityId: open.id,
              breakGlassId: open.id,
              summary: 'superseded by a new request',
            },
            db,
          );
        }
        this.repository.Insert({ id, userId: actor.userId, patientId, reason: trimmed, startedAt: now });
        this.deps.audit.Record(
          {
            ...this.Actor(actor, meta),
            action: 'breakglass.started',
            outcome: 'success',
            entityType: 'patient',
            entityId: patientId,
            reason: trimmed,
            breakGlassId: id,
            summary: 'time-boxed emergency access started',
          },
          db,
        );
      });
    } catch (error) {
      if (IsForeignKeyViolation(error)) throw AppError.NotFound('Patient not found');
      throw error;
    }
    this.deps.Publish('BreakGlassStarted', { breakGlassId: id, patientId });
    return this.Dto(this.Require(id));
  }

  End(actor: SessionContext, id: string, meta: RequestMeta): void {
    const record = this.Require(id);
    if (record.userId !== actor.userId) throw AppError.NotFound('Break-glass event not found');
    if (record.endedAt !== null)
      throw AppError.Conflict(ErrorCode.INVALID_STATE, 'Emergency access already ended');
    const now = this.deps.clock.NowIso();
    this.deps.WithTransaction((db) => {
      this.repository.End(id, now);
      this.deps.audit.Record(
        {
          ...this.Actor(actor, meta),
          action: 'breakglass.ended',
          outcome: 'success',
          entityType: 'break_glass',
          entityId: id,
          breakGlassId: id,
        },
        db,
      );
    });
  }

  List(reviewed: boolean | null, page: number, pageSize: number): { items: BreakGlassDto[]; total: number } {
    const { rows, total } = this.repository.List(reviewed, pageSize, (page - 1) * pageSize);
    return { items: rows.map((row) => this.Dto(row)), total };
  }

  Review(
    actor: SessionContext,
    id: string,
    outcome: ReviewOutcome,
    note: string | undefined,
    meta: RequestMeta,
  ): BreakGlassDto {
    const record = this.Require(id);
    if (record.reviewedAt !== null)
      throw AppError.Conflict(ErrorCode.INVALID_STATE, 'Event already reviewed');
    const now = this.deps.clock.NowIso();
    this.deps.WithTransaction((db) => {
      this.repository.SetReview(id, actor.userId, now, outcome, note && note !== '' ? note : null);
      this.deps.audit.Record(
        {
          ...this.Actor(actor, meta),
          action: 'breakglass.reviewed',
          outcome: 'success',
          entityType: 'break_glass',
          entityId: id,
          breakGlassId: id,
          summary: `outcome ${outcome}`,
        },
        db,
      );
    });
    return this.Dto(this.Require(id));
  }

  private Require(id: string): BreakGlassRecord {
    const record = this.repository.FindById(id);
    if (!record) throw AppError.NotFound('Break-glass event not found');
    return record;
  }

  private Dto(record: BreakGlassRecord): BreakGlassDto {
    return ToBreakGlassDto(record, this.WindowMinutes(), this.deps.clock.NowIso());
  }

  private Actor(
    actor: SessionContext,
    meta: RequestMeta,
  ): { userId: string; username: string; roleId: string; sourceIp: string | null } {
    return { userId: actor.userId, username: actor.username, roleId: actor.roleId, sourceIp: meta.sourceIp };
  }
}
