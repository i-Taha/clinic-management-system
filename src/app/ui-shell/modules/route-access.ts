import type { NavItem } from '../../../shared/ui-kit';

function IsPathOrChild(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * The permission a screen needs: the one of the most specific navigation entry that contains the URL.
 * Undefined when no entry matches (the shell then denies, FR-AUT-002 deny by default).
 */
export function ResolveRoutePermission(pathname: string, navItems: readonly NavItem[]): string | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const matches = navItems.filter((item) => IsPathOrChild(normalized, item.path));
  const best = matches.reduce<NavItem | undefined>(
    (current, item) => (current === undefined || item.path.length > current.path.length ? item : current),
    undefined,
  );
  return best?.permission;
}

export function CanOpenRoute(pathname: string, navItems: readonly NavItem[], granted: (permission: string) => boolean): boolean {
  const required = ResolveRoutePermission(pathname, navItems);
  return required !== undefined && granted(required);
}
