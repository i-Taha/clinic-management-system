import type { SessionContext } from '../../../shared/contracts';
import { AppError, ErrorCode } from '../../../shared/http';
import type { PasswordHistoryRepository } from '../repository/password-history-repository';
import type { UserRepository } from '../repository/user-repository';
import type { AuthDeps, RequestMeta, UserRecord } from '../types/auth-types';
import { PASSWORD_HISTORY_DEPTH, type PasswordPolicyService } from './password-policy-service';
import type { SessionService } from './session-service';

const MINUTE_MS = 60_000;
const HISTORY_KEEP = PASSWORD_HISTORY_DEPTH * 2;

/** Own-password change (US-AUT-004). Admin-side reset lives in UserService and reuses the policy service. */
export class PasswordService {
  constructor(
    private readonly deps: AuthDeps,
    private readonly users: UserRepository,
    private readonly history: PasswordHistoryRepository,
    private readonly policy: PasswordPolicyService,
    private readonly sessions: SessionService,
  ) {}

  async ChangePassword(
    session: SessionContext,
    currentPassword: string,
    newPassword: string,
    meta: RequestMeta,
  ): Promise<void> {
    const user = this.users.FindById(session.userId);
    if (!user || user.isActive !== 1) throw AppError.Unauthenticated();
    const verification = await this.deps.hasher.Verify(currentPassword, user.passwordHash);
    if (!verification.valid) throw this.RecordWrongCurrent(user, meta);

    const problems = await this.policy.Check(newPassword, {
      username: user.username,
      userId: user.id,
      currentHash: user.passwordHash,
    });
    if (problems.length > 0) {
      this.deps.audit.Record({
        action: 'auth.password.change_rejected',
        outcome: 'failure',
        entityType: 'user',
        entityId: user.id,
        userId: user.id,
        username: user.username,
        roleId: user.roleId,
        sourceIp: meta.sourceIp,
        summary: 'password policy violation',
      });
      throw new AppError(400, ErrorCode.PASSWORD_POLICY, problems[0] ?? 'Password policy violation', {
        newPassword: problems,
      });
    }

    const hash = await this.deps.hasher.Hash(newPassword);
    const now = this.deps.clock.NowIso();
    this.deps.WithTransaction((db) => {
      this.users.SetPassword(user.id, hash, false, now);
      this.history.Add(this.deps.ids.NewId(), user.id, hash, now);
      this.history.Trim(user.id, HISTORY_KEEP);
      this.sessions.RevokeAllForUser(user.id, 'password_change', session.sessionId);
      this.deps.audit.Record(
        {
          action: 'auth.password.changed',
          outcome: 'success',
          entityType: 'user',
          entityId: user.id,
          userId: user.id,
          username: user.username,
          roleId: user.roleId,
          sourceIp: meta.sourceIp,
          summary: 'own password changed; other sessions revoked',
        },
        db,
      );
    });
  }

  /** A wrong current password counts as a failed attempt (AC-AUT-004-4) and can lock the account. */
  private RecordWrongCurrent(user: UserRecord, meta: RequestMeta): AppError {
    const { config, clock } = this.deps;
    const now = clock.NowIso();
    this.deps.WithTransaction((db) => {
      const failures = this.users.RegisterFailure(user.id, now);
      const actor = {
        userId: user.id,
        username: user.username,
        roleId: user.roleId,
        sourceIp: meta.sourceIp,
      };
      this.deps.audit.Record(
        {
          ...actor,
          action: 'auth.password.change_failed',
          outcome: 'failure',
          summary: 'wrong current password',
        },
        db,
      );
      if (failures >= config.maxLoginAttempts) {
        const until = new Date(clock.Now().getTime() + config.lockoutMinutes * MINUTE_MS).toISOString();
        this.users.Lock(user.id, until, now);
        this.sessions.RevokeAllForUser(user.id, 'admin_revoke');
        this.deps.audit.Record(
          {
            ...actor,
            action: 'auth.lockout',
            outcome: 'denied',
            summary: 'locked after failed password changes',
          },
          db,
        );
      }
    });
    return AppError.Validation('Current password is incorrect.', {
      currentPassword: ['Current password is incorrect.'],
    });
  }
}
