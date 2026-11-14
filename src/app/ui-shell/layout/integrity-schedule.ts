/** Gentle polling of the audit integrity status: on route change (throttled) and every 5 minutes. */
export const INTEGRITY_POLL_MS = 5 * 60 * 1000;
export const INTEGRITY_ROUTE_THROTTLE_MS = 30 * 1000;

export interface IntegrityCheckInput {
  nowMs: number;
  lastCheckedMs: number | null;
  pathname: string;
}

/**
 * Route-change check: always the first time, always on the audit screens (the Admin may just have run a
 * verification), otherwise at most once per 30 seconds.
 */
export function ShouldCheckOnRouteChange({ nowMs, lastCheckedMs, pathname }: IntegrityCheckInput): boolean {
  if (lastCheckedMs === null) return true;
  if (pathname === '/audit' || pathname.startsWith('/audit/')) return true;
  return nowMs - lastCheckedMs >= INTEGRITY_ROUTE_THROTTLE_MS;
}
