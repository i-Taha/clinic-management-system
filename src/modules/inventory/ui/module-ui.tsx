import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { InventoryPage } from './inventory-page';
import './inventory.css';

/** UI entry of the Inventory / Pharmacy module (lazy-loaded by the shell). */
export const moduleUi: ModuleUi = {
  code: 'INV',
  navItems: manifest.ui.navItems,
  routes: [{ path: '', element: <InventoryPage /> }],
};
