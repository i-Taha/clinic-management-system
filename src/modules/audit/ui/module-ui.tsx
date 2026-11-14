import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { AuditViewerPage } from './audit-viewer-page';

/** UI entry of the Audit & Compliance module (lazy-loaded by the shell). */
export const moduleUi: ModuleUi = {
  code: 'AUD',
  navItems: manifest.ui.navItems,
  routes: [{ path: '', element: <AuditViewerPage /> }],
};
