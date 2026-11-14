import { ModulePlaceholder, type ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';

/** UI entry of the Billing & Invoicing module (lazy-loaded by the shell). Replace the placeholder with real pages. */
export const moduleUi: ModuleUi = {
  code: 'BIL',
  navItems: manifest.ui.navItems,
  routes: [{ path: '', element: <ModulePlaceholder title="Billing" code="BIL" /> }],
};
