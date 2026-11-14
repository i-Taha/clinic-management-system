import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError, SetCsrfToken, SetUnauthenticatedHandler } from '../../../shared/ui-kit';

export interface CurrentUser {
  id: string;
  displayName: string;
  role: string;
  permissions: string[];
  mustChangePassword: boolean;
  /** Seconds of inactivity before the server expires the session. */
  idleTimeoutSeconds?: number;
  /** Admin-only notice (demo accounts with default passwords, F-16). */
  securityNotice?: string | null;
}

type AuthStatus = 'loading' | 'anonymous' | 'authenticated';

export interface AuthState {
  status: AuthStatus;
  user: CurrentUser | null;
  Login(username: string, password: string): Promise<void>;
  Logout(message?: string): Promise<void>;
  /** Keep-alive: a cheap authenticated call refreshes the server-side sliding session. */
  Refresh(): Promise<void>;
  /** Re-reads the signed-in account (e.g. after the forced password change); null when that fails. */
  ReloadUser(): Promise<CurrentUser | null>;
  HasPermission(permission: string): boolean;
  /** Message shown on the login page after an automatic sign-out. */
  notice: string | null;
}

const AuthContext = createContext<AuthState | null>(null);

interface LoginResponse {
  user: CurrentUser;
  csrfToken: string;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const statusRef = useRef<AuthStatus>('loading');
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const LoadSession = useCallback(async () => {
    try {
      const me = await api.Get<CurrentUser>('/auth/me');
      const csrf = await api.Get<{ csrfToken: string }>('/auth/csrf');
      SetCsrfToken(csrf.data.csrfToken);
      setUser(me.data);
      setStatus('authenticated');
    } catch {
      setUser(null);
      setStatus('anonymous');
    }
  }, []);

  useEffect(() => {
    void LoadSession();
  }, [LoadSession]);

  const Logout = useCallback(async (message?: string) => {
    try {
      await api.Post('/auth/logout');
    } catch {
      // already signed out
    }
    SetCsrfToken('');
    setUser(null);
    setNotice(message ?? null);
    setStatus('anonymous');
  }, []);

  useEffect(() => {
    SetUnauthenticatedHandler(() => {
      // A 401 during the very first session probe just means "not signed in yet": no banner.
      if (statusRef.current !== 'authenticated') return;
      setUser(null);
      setNotice('Your session has ended. Please sign in again.');
      setStatus('anonymous');
    });
    return () => SetUnauthenticatedHandler(null);
  }, []);

  const Login = useCallback(async (username: string, password: string) => {
    const result = await api.Post<LoginResponse>('/auth/login', { username, password });
    SetCsrfToken(result.data.csrfToken);
    setUser(result.data.user);
    setNotice(null);
    setStatus('authenticated');
  }, []);

  const Refresh = useCallback(async () => {
    try {
      await api.Get('/auth/me');
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) throw error;
    }
  }, []);

  const ReloadUser = useCallback(async (): Promise<CurrentUser | null> => {
    try {
      const me = await api.Get<CurrentUser>('/auth/me');
      setUser(me.data);
      return me.data;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      status,
      user,
      Login,
      Logout,
      Refresh,
      ReloadUser,
      notice,
      HasPermission: (permission) => user?.permissions.includes(permission) ?? false,
    }),
    [status, user, Login, Logout, Refresh, ReloadUser, notice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
