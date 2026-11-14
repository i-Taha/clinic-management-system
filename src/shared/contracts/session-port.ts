/** The authenticated caller attached to a request after session resolution. */
export interface SessionContext {
  sessionId: string;
  userId: string;
  username: string;
  displayName: string;
  roleId: string;
  permissions: readonly string[];
  /** SHA-256 hex of the CSRF token bound to this session. */
  csrfTokenHash: string;
  mustChangePassword: boolean;
  /** Seconds of inactivity until the session expires (drives the UI warning). */
  idleTimeoutSeconds: number;
  /** Active break-glass grant, when any. */
  breakGlass?: { breakGlassId: string; patientId: string; expiresAt: string } | null;
}

export type SessionResolution =
  { kind: 'valid'; session: SessionContext } | { kind: 'expired' } | { kind: 'none' };

/**
 * Implemented by the AUT module. Looks up the session by the RAW cookie token (the implementation hashes it),
 * applies idle/absolute expiry and sliding refresh, and returns the caller context.
 */
export interface SessionResolverPort {
  ResolveSession(rawToken: string, sourceIp: string | null): SessionResolution;
}
