import { ModulePlaceholder, type ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';

/** UI entry of the Appointments module (lazy-loaded by the shell). Replace the placeholder with real pages. */
export const moduleUi: ModuleUi = {
  code: 'APT',
  navItems: manifest.ui.navItems,
  routes: [{ path: '', element: <ModulePlaceholder title="Appointments" code="APT" /> }],
};
