import { Skeleton } from '../../shared/ui-kit';
import { useAuth } from './auth/auth-context';
import { AppShell } from './layout/app-shell';
import { LoginPage } from './pages/login-page';

export function App() {
  const { status } = useAuth();
  if (status === 'loading') {
    return (
      <div className="cms-login">
        <Skeleton />
      </div>
    );
  }
  return status === 'authenticated' ? <AppShell /> : <LoginPage />;
}
