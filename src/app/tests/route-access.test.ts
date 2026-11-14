import { describe, expect, it } from 'vitest';
import { CanOpenRoute, ResolveRoutePermission } from '../ui-shell/modules/route-access';

const nav = (path: string, permission: string) => ({ label: path, path, permission, order: 1 });
const authNav = [nav('/users', 'users.read'), nav('/account', 'auth.changeOwnPassword')];
const aptNav = [
  nav('/appointments', 'appointments.read'),
  nav('/appointments/queue', 'appointments.read'),
  nav('/appointments/schedules', 'schedules.manage'),
];
const only = (...granted: string[]) => (permission: string) => granted.includes(permission);

describe('route gate (BUG-005)', () => {
  it('uses the permission of the most specific nav entry', () => {
    expect(ResolveRoutePermission('/appointments/schedules', aptNav)).toBe('schedules.manage');
    expect(ResolveRoutePermission('/appointments/schedules/', aptNav)).toBe('schedules.manage');
    expect(ResolveRoutePermission('/appointments/123', aptNav)).toBe('appointments.read');
    expect(ResolveRoutePermission('/users/new', authNav)).toBe('users.read');
  });

  it('does not let a permission for another entry of the same module open the screen', () => {
    expect(CanOpenRoute('/users', authNav, only('auth.changeOwnPassword'))).toBe(false);
    expect(CanOpenRoute('/users/new', authNav, only('auth.changeOwnPassword'))).toBe(false);
    expect(CanOpenRoute('/appointments/schedules', aptNav, only('appointments.read'))).toBe(false);
    expect(CanOpenRoute('/account', authNav, only('auth.changeOwnPassword'))).toBe(true);
    expect(CanOpenRoute('/appointments/queue', aptNav, only('appointments.read'))).toBe(true);
    expect(CanOpenRoute('/users', authNav, only('users.read'))).toBe(true);
  });

  it('denies by default when no entry matches, and does not match on a name prefix', () => {
    expect(ResolveRoutePermission('/usersx', authNav)).toBeUndefined();
    expect(CanOpenRoute('/unknown', authNav, only('users.read', 'auth.changeOwnPassword'))).toBe(false);
    expect(CanOpenRoute('/users', [], only('users.read'))).toBe(false);
  });
});
