import type { SessionContext } from '../../../shared/contracts';
import { AppError, ErrorCode } from '../../../shared/http';
import { IsShowcaseRole, SHOWCASE_BANNER } from '../data/permission-matrix';
import type { UserRepository } from '../repository/user-repository';
import type { AuthDeps, RequestMeta, SessionUserDto, UserRecord } from '../types/auth-types';
import type { DemoAccountCheck } from './demo-account-check';
import type { PermissionService } from './permission-service';
import type { SessionService } from './session-service';

export const INVALID_CREDENTIALS_MESSAGE = 'Invalid username or password.';
const MINUTE_MS = 60_000;

export interface LoginResult {
  user: SessionUserDto;
  csrfToken: string;
  token: string;
}

function InvalidCredentials(): AppError {
  return new AppError(401, ErrorCode.UNAUTHENTICATED, INVALID_CREDENTIALS_MESSAGE);
}

/** Login, logout and current-user lookup (US-AUT-001) with lockout and timing equalization (US-AUT-005). */
export class AuthService {
  private dummyHash: Promise<string> | null = null;

  constructor(
    private readonly deps: AuthDeps,
    private readonly users: UserRepository,
    private readonly sessions: SessionService,
    private readonly permissions: PermissionService,
    private readonly demoAccounts: DemoAccountCheck,
  ) {}

  async Login(username: string, password: string, meta: RequestMeta): Promise<LoginResult> {
    const user = this.users.FindByUsername(username);
    // Unknown usernames are verified against a real dummy hash (same iteration count) so timing does not leak existence.
    const verification = await this.deps.hasher.Verify(
      password,
      user?.passwordHash ?? (await this.GetDummyHash()),
    );
    if (!user) throw this.RecordUnknownUser(meta);
    const nowMs = this.deps.clock.Now().getTime();
    if (!user.isActive) throw this.RecordFailure(user, meta, 'account inactive');
    // Demo-only role (security-design 4.5): refused with the generic response (and audited) unless the flag is on.
    if (IsShowcaseRole(user.roleId) && !this.deps.config.demoShowcaseEnabled) {
      throw this.RecordFailure(user, meta, 'showcase role disabled');
    }
    if (user.lockedUntil !== null && Date.parse(user.lockedUntil) > nowMs) {
      this.deps.audit.Record({
        ...this.Actor(user, meta),
        action: 'auth.login.locked',
        outcome: 'denied',
        summary: 'login attempt while locked',
      });
      // F-07: same generic 401 as an unknown user (no account enumeration); the lock stays audited.
      throw InvalidCredentials();
    }
    if (!verification.valid) throw this.RecordWrongPassword(user, meta);
    const upgradedHash = verification.needsRehash ? await this.deps.hasher.Hash(password) : null;
    return this.CompleteLogin(user, meta, upgradedHash);
  }

  Logout(session: SessionContext, meta: RequestMeta): void {
    this.deps.WithTransaction((db) => {
      this.sessions.Revoke(session.sessionId, 'logout');
      this.deps.audit.Record(
        {
          action: 'auth.logout',
          outcome: 'success',
          entityType: 'session',
          entityId: session.sessionId,
          userId: session.userId,
          username: session.username,
          roleId: session.roleId,
          sourceIp: meta.sourceIp,
        },
        db,
      );
    });
    this.deps.Publish('UserLoggedOut', { userId: session.userId });
  }

  /** Current user for GET /auth/me (also the keep-alive call of the UI idle timer). */
  GetCurrentUser(session: SessionContext): SessionUserDto {
    const user = this.users.FindById(session.userId);
    return this.ToSessionUser(session.userId, user?.roleName ?? session.roleId, {
      username: session.username,
      displayName: session.displayName,
      roleId: session.roleId,
      permissions: session.permissions,
      mustChangePassword: session.mustChangePassword,
      breakGlass: session.breakGlass ?? null,
    });
  }

  private CompleteLogin(user: UserRecord, meta: RequestMeta, upgradedHash: string | null): LoginResult {
    const now = this.deps.clock.NowIso();
    const created = this.deps.WithTransaction((db) => {
      this.users.RegisterSuccess(user.id, now);
      if (upgradedHash) this.users.ReplaceHash(user.id, upgradedHash);
      const session = this.sessions.CreateSession(user.id, meta.sourceIp, meta.userAgent);
      this.deps.audit.Record(
        {
          ...this.Actor(user, meta),
          action: 'auth.login.success',
          outcome: 'success',
          entityType: 'session',
          entityId: session.sessionId,
        },
        db,
      );
      return session;
    });
    this.deps.Publish('UserLoggedIn', { userId: user.id });
    return {
      token: created.token,
      csrfToken: created.csrfToken,
      user: this.ToSessionUser(user.id, user.roleName, {
        username: user.username,
        displayName: user.displayName,
        roleId: user.roleId,
        permissions: this.permissions.GetPermissions(user.roleId),
        mustChangePassword: user.mustChangePassword === 1,
        breakGlass: null,
      }),
    };
  }

  private RecordWrongPassword(user: UserRecord, meta: RequestMeta): AppError {
    const { config, clock } = this.deps;
    const now = clock.NowIso();
    this.deps.WithTransaction((db) => {
      const failures = this.users.RegisterFailure(user.id, now);
      this.deps.audit.Record(
        {
          ...this.Actor(user, meta),
          action: 'auth.login.failed',
          outcome: 'failure',
          summary: `bad credentials, attempt ${failures}`,
        },
        db,
      );
      if (failures >= config.maxLoginAttempts) {
        const until = new Date(clock.Now().getTime() + config.lockoutMinutes * MINUTE_MS).toISOString();
        this.users.Lock(user.id, until, now);
        this.deps.audit.Record(
          {
            ...this.Actor(user, meta),
            action: 'auth.lockout',
            outcome: 'denied',
            summary: `locked for ${config.lockoutMinutes} minutes`,
          },
          db,
        );
      }
    });
    return InvalidCredentials();
  }

  private RecordFailure(user: UserRecord, meta: RequestMeta, reason: string): AppError {
    this.deps.audit.Record({
      ...this.Actor(user, meta),
      action: 'auth.login.failed',
      outcome: 'failure',
      summary: reason,
    });
    return InvalidCredentials();
  }

  /** The attempted name is NOT stored: a mistyped password in the username field must not reach the audit log. */
  private RecordUnknownUser(meta: RequestMeta): AppError {
    this.deps.audit.Record({
      action: 'auth.login.failed',
      outcome: 'failure',
      summary: 'unknown username',
      sourceIp: meta.sourceIp,
    });
    return InvalidCredentials();
  }

  private Actor(
    user: UserRecord,
    meta: RequestMeta,
  ): { userId: string; username: string; roleId: string; sourceIp: string | null } {
    return { userId: user.id, username: user.username, roleId: user.roleId, sourceIp: meta.sourceIp };
  }

  private ToSessionUser(
    id: string,
    role: string,
    rest: Pick<
      SessionUserDto,
      'username' | 'displayName' | 'roleId' | 'mustChangePassword' | 'breakGlass'
    > & {
      permissions: readonly string[];
    },
  ): SessionUserDto {
    return {
      id,
      role,
      ...rest,
      securityNotice: IsShowcaseRole(rest.roleId)
        ? SHOWCASE_BANNER
        : rest.permissions.includes('users.manage')
          ? this.demoAccounts.GetNotice()
          : null,
      permissions: [...rest.permissions],
      idleTimeoutSeconds: this.deps.config.sessionTimeoutMinutes * 60,
    };
  }

  private GetDummyHash(): Promise<string> {
    this.dummyHash ??= this.deps.hasher.Hash(`dummy-${this.deps.ids.NewId()}`);
    return this.dummyHash;
  }
}
