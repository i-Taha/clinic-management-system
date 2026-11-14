import type { NavItem } from '../../../shared/ui-kit';

export const DASHBOARD_PATH = '/dashboard';

/**
 * Where "/" sends a signed-in user: the role dashboard (RPT) when the role may see it, otherwise the first
 * navigation entry the role has. Undefined when the role has no screens at all.
 */
export function ResolveHomePath(navItems: readonly NavItem[]): string | undefined {
  if (navItems.some((item) => item.path === DASHBOARD_PATH)) return DASHBOARD_PATH;
  return navItems[0]?.path;
}
