import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { LabsPage } from './labs-page';
import { PrescriptionPage } from './prescription-page';
import { PrescriptionsPage } from './prescriptions-page';
import { PrintPage } from './print-page';
import './rx.css';

/**
 * UI entry of the Prescriptions & Lab Orders module (lazy-loaded by the shell).
 * Static paths come before `:id`. `visit-extension.tsx` exports the tabs VIS can embed.
 */
export const moduleUi: ModuleUi = {
  code: 'RX',
  navItems: manifest.ui.navItems,
  routes: [
    { path: '', element: <PrescriptionsPage /> },
    { path: 'labs', element: <LabsPage /> },
    { path: 'new', element: <PrescriptionPage /> },
    { path: ':id', element: <PrescriptionPage /> },
    { path: ':id/print', element: <PrintPage /> },
  ],
};
