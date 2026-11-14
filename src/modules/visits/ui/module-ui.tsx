import { ModulePlaceholder, type ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';

/** UI entry of the Clinical Visits module (lazy-loaded by the shell). Replace the placeholder with real pages. */
export const moduleUi: ModuleUi = {
  code: 'VIS',
  navItems: manifest.ui.navItems,
  routes: [{ path: '', element: <ModulePlaceholder title="Clinical visits" code="VIS" /> }],
};
