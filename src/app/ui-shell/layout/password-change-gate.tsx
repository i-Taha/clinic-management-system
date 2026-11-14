import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '../../../shared/ui-kit';
import { useAuth } from '../auth/auth-context';
import { ACCOUNT_PATH } from '../auth/password-change-rule';

/**
 * Shown instead of a module screen while the account still must change its password (AUT answers 403
 * PASSWORD_CHANGE_REQUIRED for every other screen's API). It re-reads the account first, so a password that was
 * just changed on /account is honoured; otherwise it sends the user to /account.
 */
export function PasswordChangeGate() {
  const { ReloadUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    void ReloadUser().then((fresh) => {
      if (!cancelled && fresh?.mustChangePassword !== false) navigate(ACCOUNT_PATH, { replace: true });
    });
    return () => {
      cancelled = true;
    };
  }, [ReloadUser, navigate]);

  return <Skeleton />;
}
