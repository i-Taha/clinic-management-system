import { useState, type FormEvent } from 'react';
import { ApiError, Banner, Button, TextField } from '../../../shared/ui-kit';
import { useAuth } from '../auth/auth-context';

export function LoginPage() {
  const { Login, notice } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const Submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    if (username.trim() === '' || password === '') {
      setError('Enter your username and password.');
      return;
    }
    setBusy(true);
    try {
      await Login(username.trim(), password);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cms-login">
      <form className="cms-login__card" onSubmit={(event) => void Submit(event)} noValidate>
        <h1 className="cms-login__title">Clinic Management System</h1>
        <p className="cms-login__subtitle">Sign in to continue</p>
        {notice ? <Banner kind="info">{notice}</Banner> : null}
        {error ? <Banner kind="error">{error}</Banner> : null}
        <TextField
          label="Username"
          name="username"
          autoComplete="username"
          autoFocus
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </div>
  );
}
