import { NavLink, useLocation } from 'react-router-dom';
import { Banner, Button } from '../../../shared/ui-kit';
import { useAuth } from '../auth/auth-context';
import { MustChangePasswordHere } from '../auth/password-change-rule';
import { SessionTimer } from '../auth/session-timer';
import { ModuleHost } from '../modules/module-host';
import { GetNavItems } from '../modules/module-registry';
import { IntegrityBanner } from './integrity-banner';
import { PasswordChangeGate } from './password-change-gate';

/** Authenticated layout: header, permission-filtered navigation, module content area. */
export function AppShell() {
  const { user, Logout } = useAuth();
  const { pathname } = useLocation();
  const navItems = GetNavItems(user?.permissions ?? []);
  const mustChange = MustChangePasswordHere(user?.mustChangePassword, pathname);

  return (
    <div className="cms-shell">
      <a className="cms-skip-link cms-no-print" href="#main">
        Skip to content
      </a>
      <header className="cms-header cms-no-print">
        <span className="cms-brand">Clinic Management System</span>
        <div className="cms-user">
          <div>
            <div>{user?.displayName}</div>
            <div className="cms-user__role">{user?.role}</div>
          </div>
          <Button variant="secondary" onClick={() => void Logout()}>
            Sign out
          </Button>
        </div>
      </header>
      <nav className="cms-nav cms-no-print" aria-label="Main">
        <ul className="cms-nav__list">
          {navItems.map((item) => (
            <li key={item.path}>
              <NavLink className="cms-nav__link" to={item.path} end={false}>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main id="main" className="cms-main">
        <IntegrityBanner />
        {user?.securityNotice ? (
          <div className="cms-no-print">
            <Banner kind="warning" title="Default demo passwords in use">
              {user.securityNotice}
            </Banner>
          </div>
        ) : null}
        {user?.mustChangePassword ? (
          <div className="cms-no-print">
            <Banner kind="warning" title="Password change required">
              You must change your password before you can use the rest of the system.
            </Banner>
          </div>
        ) : null}
        {mustChange ? <PasswordChangeGate /> : <ModuleHost />}
      </main>
      <SessionTimer />
    </div>
  );
}
