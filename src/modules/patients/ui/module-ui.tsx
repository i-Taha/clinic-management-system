import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { EditPage } from './edit-page';
import { PatientDetailPage } from './patient-detail-page';
import { PatientListPage } from './patient-list-page';
import './patients.css';
import { RegisterPage } from './register-page';

/** UI entry of the Patients module (lazy-loaded by the shell): list + search, register, detail (tabs), edit. */
export const moduleUi: ModuleUi = {
  code: 'PAT',
  navItems: manifest.ui.navItems,
  routes: [
    { path: '', element: <PatientListPage /> },
    { path: 'new', element: <RegisterPage /> },
    { path: ':id', element: <PatientDetailPage /> },
    { path: ':id/edit', element: <EditPage /> },
  ],
};
