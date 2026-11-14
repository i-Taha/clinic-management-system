import { useLocation } from 'react-router-dom';
import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { DashboardPage } from './dashboard-page';
import { ReportPage } from './report-page';
import { ReportsPage } from './reports-page';
import './reports.css';

/** The same route table is mounted under /dashboard and /reports (manifest extraBasePaths): pick by URL. */
function IndexRoute() {
  const { pathname } = useLocation();
  return pathname.startsWith('/dashboard') ? <DashboardPage /> : <ReportsPage />;
}

/** UI entry of the Reports & Dashboard module (lazy-loaded by the shell). */
export const moduleUi: ModuleUi = {
  code: 'RPT',
  navItems: manifest.ui.navItems,
  routes: [
    { path: '', element: <IndexRoute /> },
    { path: ':name', element: <ReportPage /> },
  ],
};
