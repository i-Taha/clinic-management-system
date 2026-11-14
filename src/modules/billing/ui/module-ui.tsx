import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { BillingPage } from './billing-page';
import './billing.css';

/** UI entry of the Billing & Invoicing module (lazy-loaded by the shell). */
export const moduleUi: ModuleUi = {
  code: 'BIL',
  navItems: manifest.ui.navItems,
  routes: [{ path: '', element: <BillingPage /> }],
};
