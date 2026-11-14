import { ModulePlaceholder, type ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';

/** UI entry of the Audit & Compliance module (lazy-loaded by the shell). Replace the placeholder with real pages. */
export const moduleUi: ModuleUi = {
  code: 'AUD',
  navItems: manifest.ui.navItems,
  routes: [{ path: '', element: <ModulePlaceholder title="Audit log" code="AUD" /> }],
};
