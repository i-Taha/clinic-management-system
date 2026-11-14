import type { ReactNode } from 'react';

export interface NavItem {
  label: string;
  path: string;
  permission: string;
  order: number;
}

export interface ModuleRouteDef {
  /** Path relative to the module base path; '' is the module's index page. */
  path: string;
  element: ReactNode;
}

/** What each module's `ui/module-ui.tsx` exports (lazy-loaded by the shell). */
export interface ModuleUi {
  code: string;
  navItems: NavItem[];
  routes: ModuleRouteDef[];
}
