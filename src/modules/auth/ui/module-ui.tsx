import { useLocation } from 'react-router-dom';
import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { AccountPage } from './account-page';
import './auth.css';
import { BreakGlassReviewPage } from './break-glass-review-page';
import { UserDetailPage } from './user-detail-page';
import { UserFormPage } from './user-form-page';
import { UsersPage } from './users-page';

/** The same route table is mounted under /users and /account (manifest extraBasePaths): pick by URL. */
function IndexRoute() {
  const { pathname } = useLocation();
  return pathname.startsWith('/account') ? <AccountPage /> : <UsersPage />;
}

/** UI entry of the Authentication & Users module (lazy-loaded by the shell). */
export const moduleUi: ModuleUi = {
  code: 'AUT',
  navItems: manifest.ui.navItems,
  routes: [
    { path: '', element: <IndexRoute /> },
    { path: 'new', element: <UserFormPage /> },
    { path: 'break-glass', element: <BreakGlassReviewPage /> },
    { path: ':id', element: <UserDetailPage /> },
  ],
};
