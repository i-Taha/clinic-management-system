import { describe, expect, it } from 'vitest';
import { MustChangePasswordHere, IsAccountPath } from '../ui-shell/auth/password-change-rule';
import {
  INTEGRITY_POLL_MS,
  INTEGRITY_ROUTE_THROTTLE_MS,
  ShouldCheckOnRouteChange,
} from '../ui-shell/layout/integrity-schedule';
import { ResolveHomePath } from '../ui-shell/modules/home-path';

const nav = (path: string, order: number) => ({ label: path, path, permission: 'x', order });

describe('shell home route', () => {
  it('sends users who may see the dashboard to /dashboard even when another entry comes first', () => {
    expect(ResolveHomePath([nav('/patients', 0), nav('/dashboard', 1)])).toBe('/dashboard');
  });

  it('falls back to the first entry, or nothing when the role has no screens', () => {
    expect(ResolveHomePath([nav('/patients', 1), nav('/appointments', 2)])).toBe('/patients');
    expect(ResolveHomePath([])).toBeUndefined();
  });
});

describe('forced password change', () => {
  it('only /account (and below) stays reachable while the flag is set', () => {
    expect(IsAccountPath('/account')).toBe(true);
    expect(IsAccountPath('/account/security')).toBe(true);
    expect(IsAccountPath('/accounting')).toBe(false);
    expect(MustChangePasswordHere(true, '/dashboard')).toBe(true);
    expect(MustChangePasswordHere(true, '/account')).toBe(false);
    expect(MustChangePasswordHere(false, '/dashboard')).toBe(false);
    expect(MustChangePasswordHere(undefined, '/dashboard')).toBe(false);
  });
});

describe('integrity banner polling', () => {
  it('polls every 5 minutes and checks on a route change at most every 30 seconds', () => {
    expect(INTEGRITY_POLL_MS).toBe(300_000);
    const base = { nowMs: 1_000_000, pathname: '/patients' };
    expect(ShouldCheckOnRouteChange({ ...base, lastCheckedMs: null })).toBe(true);
    expect(ShouldCheckOnRouteChange({ ...base, lastCheckedMs: base.nowMs - 1_000 })).toBe(false);
    expect(ShouldCheckOnRouteChange({ ...base, lastCheckedMs: base.nowMs - INTEGRITY_ROUTE_THROTTLE_MS })).toBe(true);
  });

  it('always re-checks on the audit screens', () => {
    expect(ShouldCheckOnRouteChange({ nowMs: 5, lastCheckedMs: 4, pathname: '/audit' })).toBe(true);
    expect(ShouldCheckOnRouteChange({ nowMs: 5, lastCheckedMs: 4, pathname: '/audit/integrity' })).toBe(true);
    expect(ShouldCheckOnRouteChange({ nowMs: 5, lastCheckedMs: 4, pathname: '/auditor' })).toBe(false);
  });
});
