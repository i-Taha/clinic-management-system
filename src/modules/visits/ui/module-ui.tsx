import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { VisitWorkspace } from './visit-workspace';
import { VisitsPage } from './visits-page';
import './visits.css';

/** UI entry of the Clinical Visits module (lazy-loaded by the shell). */
export const moduleUi: ModuleUi = {
  code: 'VIS',
  navItems: manifest.ui.navItems,
  routes: [
    { path: '', element: <VisitsPage /> },
    { path: ':visitId', element: <VisitWorkspace /> },
  ],
};
