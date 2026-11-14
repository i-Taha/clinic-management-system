import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { SettingsPage } from './settings-page';

/** UI entry of the Settings & Backup module (lazy-loaded by the shell). */
export const moduleUi: ModuleUi = {
  code: 'SET',
  navItems: manifest.ui.navItems,
  routes: [{ path: '', element: <SettingsPage /> }],
};
