import { NavLink } from 'react-router-dom';
import { Button } from '../../../shared/ui-kit';
import { useAuth } from '../auth/auth-context';
import { SessionTimer } from '../auth/session-timer';
import { ModuleHost } from '../modules/module-host';
import { GetNavItems } from '../modules/module-registry';

/** Authenticated layout: header, permission-filtered navigation, module content area. */
export function AppShell() {
  const { user, Logout } = useAuth();
  const navItems = GetNavItems(user?.permissions ?? []);

  return (
    <div className="cms-shell">
      <a className="cms-skip-link" href="#main">
        Skip to content
      </a>
      <header className="cms-header">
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
      <nav className="cms-nav" aria-label="Main">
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
        <ModuleHost />
      </main>
      <SessionTimer />
    </div>
  );
}
