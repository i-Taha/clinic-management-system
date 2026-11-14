import { useState, type FormEvent } from 'react';
import { ApiError, Banner, Button, TextField, api } from '../../../shared/ui-kit';
import { EmergencyAccess } from './emergency-access';

const MIN_LENGTH = 12;

interface AccountPageProps {
  canUseBreakGlass?: boolean;
}

/** US-AUT-004: change own password. Also hosts the break-glass request (US-AUT-006) for clinical roles. */
export function AccountPage({ canUseBreakGlass = true }: AccountPageProps) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const Submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setMessage(null);
    setFormError(null);
    const found: Record<string, string> = {};
    if (!current) found.currentPassword = 'This field is required.';
    if ([...next].length < MIN_LENGTH) found.newPassword = `Use at least ${MIN_LENGTH} characters.`;
    if (next !== confirm) found.confirm = 'The passwords do not match.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await api.Post('/auth/change-password', { currentPassword: current, newPassword: next });
      setMessage('Your password was changed. Your other sessions were signed out.');
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (caught) {
      if (caught instanceof ApiError) {
        const fields = caught.fieldErrors ?? {};
        setErrors(Object.fromEntries(Object.entries(fields).map(([key, list]) => [key, list.join(' ')])));
        setFormError(caught.message);
      } else setFormError('Could not change the password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="aut-page" aria-labelledby="aut-account-title">
      <h1 id="aut-account-title">My account</h1>
      <h2>Change password</h2>
      <p className="aut-hint">
        Use at least {MIN_LENGTH} characters. Avoid common passwords, your username and your last 5 passwords.
      </p>
      <form className="aut-form" onSubmit={(event) => void Submit(event)} noValidate>
        {message ? <Banner kind="success">{message}</Banner> : null}
        {formError ? <Banner kind="error">{formError}</Banner> : null}
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={current}
          error={errors.currentPassword}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          value={next}
          error={errors.newPassword}
          onChange={(e) => setNext(e.target.value)}
        />
        <TextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          error={errors.confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <div className="aut-actions">
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Change password'}
          </Button>
        </div>
      </form>
      {canUseBreakGlass ? <EmergencyAccess /> : null}
    </section>
  );
}
