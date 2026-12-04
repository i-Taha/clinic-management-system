import { createHash, randomBytes } from 'node:crypto';
import type { SessionContext, SessionResolution, SessionResolverPort } from '../../../shared/contracts';
import { HashCsrfToken } from '../../../shared/http';
import { IsShowcaseRole } from '../data/permission-matrix';
import type { SessionRepository } from '../repository/session-repository';
import type { UserRepository } from '../repository/user-repository';
import type { AuthDeps, RevokeReason } from '../types/auth-types';
import type { PermissionService } from './permission-service';

/** Sliding refresh happens at most once per minute (security-design 5). */
const REFRESH_INTERVAL_MS = 60_000;
const MAX_CONCURRENT_SESSIONS = 3;
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const REAP_GRACE_MS = 24 * HOUR_MS;

export type ActiveGrantLookup = (userId: string) => SessionContext['breakGlass'];

export interface CreatedSession {
  sessionId: string;
  token: string;
  csrfToken: string;
}

export function HashSessionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/**
 * The CSRF token is derived from the (HttpOnly, never script-readable) session token, so it stays stable across
 * browser tabs while remaining unguessable without the cookie. Only its SHA-256 is stored.
 */
export function DeriveCsrfToken(sessionToken: string): string {
  return createHash('sha256').update(`csrf-v1:${sessionToken}`, 'utf8').digest('hex');
}

/** Implements SessionResolverPort: cookie token hash lookup, idle 15 min / absolute 8 h, sliding refresh. */
export class SessionService implements SessionResolverPort {
  constructor(
    private readonly deps: AuthDeps,
    private readonly sessions: SessionRepository,
    private readonly users: UserRepository,
    private readonly permissions: PermissionService,
    private readonly getActiveGrant: ActiveGrantLookup,
  ) {}

  /** New random 256-bit token; previous sessions beyond the concurrent cap are revoked (oldest first). */
  CreateSession(userId: string, sourceIp: string | null, userAgent: string | null): CreatedSession {
    const { clock, config, ids } = this.deps;
    const token = randomBytes(32).toString('base64url');
    const csrfToken = DeriveCsrfToken(token);
    const now = clock.NowIso();
    const expiresAt = new Date(clock.Now().getTime() + config.sessionAbsoluteHours * HOUR_MS).toISOString();
    const open = this.sessions.ListOpenForUser(userId, now);
    for (const stale of open.slice(0, Math.max(0, open.length - (MAX_CONCURRENT_SESSIONS - 1)))) {
      this.sessions.Revoke(stale.id, 'expired', now);
    }
    const sessionId = ids.NewId();
    this.sessions.Insert({
      id: sessionId,
      userId,
      tokenHash: HashSessionToken(token),
      csrfTokenHash: HashCsrfToken(csrfToken),
      now,
      expiresAt,
      ipAddress: sourceIp,
      userAgent,
    });
    return { sessionId, token, csrfToken };
  }

  ResolveSession(rawToken: string, _sourceIp: string | null): SessionResolution {
    const row = this.sessions.FindByTokenHash(HashSessionToken(rawToken));
    if (!row || row.revokedAt) return { kind: 'none' };
    const { clock, config } = this.deps;
    const nowMs = clock.Now().getTime();
    if (nowMs >= Date.parse(row.expiresAt)) return this.Expire(row.id, row.userId, 'expired');
    if (nowMs - Date.parse(row.lastActivityAt) >= config.sessionTimeoutMinutes * MINUTE_MS) {
      return this.Expire(row.id, row.userId, 'idle_timeout');
    }
    const user = this.users.FindById(row.userId);
    if (!user || !user.isActive) {
      this.sessions.Revoke(row.id, 'deactivated', clock.NowIso());
      return { kind: 'none' };
    }
    if (IsShowcaseRole(user.roleId) && !config.demoShowcaseEnabled) {
      this.sessions.Revoke(row.id, 'admin_revoke', clock.NowIso());
      return { kind: 'none' };
    }
    if (nowMs - Date.parse(row.lastActivityAt) >= REFRESH_INTERVAL_MS) {
      this.sessions.Touch(row.id, clock.NowIso());
    }
    return {
      kind: 'valid',
      session: {
        sessionId: row.id,
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        roleId: user.roleId,
        permissions: this.permissions.GetPermissions(user.roleId),
        csrfTokenHash: row.csrfTokenHash,
        mustChangePassword: user.mustChangePassword === 1,
        idleTimeoutSeconds: config.sessionTimeoutMinutes * 60,
        breakGlass: this.getActiveGrant(user.id),
      },
    };
  }

  Revoke(sessionId: string, reason: RevokeReason): void {
    this.sessions.Revoke(sessionId, reason, this.deps.clock.NowIso());
  }

  RevokeAllForUser(userId: string, reason: RevokeReason, exceptSessionId: string | null = null): number {
    return this.sessions.RevokeAllForUser(userId, reason, this.deps.clock.NowIso(), exceptSessionId);
  }

  /** Removes ended sessions older than a day and expires idle ones (reaper job). Returns rows removed. */
  ReapExpired(): number {
    const nowMs = this.deps.clock.Now().getTime();
    const now = new Date(nowMs).toISOString();
    const idleCutoff = new Date(nowMs - this.deps.config.sessionTimeoutMinutes * MINUTE_MS).toISOString();
    this.sessions.ExpireIdleBefore(idleCutoff, now);
    return this.sessions.DeleteEndedBefore(new Date(nowMs - REAP_GRACE_MS).toISOString());
  }

  private Expire(sessionId: string, userId: string, reason: RevokeReason): SessionResolution {
    const now = this.deps.clock.NowIso();
    this.sessions.Revoke(sessionId, reason, now);
    try {
      this.deps.audit.Record({
        action: 'auth.session.expired',
        outcome: 'failure',
        entityType: 'session',
        entityId: sessionId,
        userId,
        summary: reason === 'idle_timeout' ? 'idle timeout' : 'absolute lifetime reached',
      });
    } catch {
      this.deps.logger.Error('could not audit session expiry', { sessionId });
    }
    return { kind: 'expired' };
  }
}
