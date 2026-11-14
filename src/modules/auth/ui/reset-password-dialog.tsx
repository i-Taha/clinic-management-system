import { useState } from 'react';
import { ApiError, Banner, Button, Modal, TextField } from '../../../shared/ui-kit';
import { userApi } from './user-api';

interface ResetPasswordDialogProps {
  userId: string;
  username: string;
  onClose: () => void;
}

/** Admin reset: generates a temporary password shown ONCE, or sets a chosen one (US-AUT-003, AC-AUT-003-4). */
export function ResetPasswordDialog({ userId, username, onClose }: ResetPasswordDialogProps) {
  const [chosen, setChosen] = useState('');
  const [temporary, setTemporary] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const Submit = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const result = await userApi.resetPassword(userId, chosen || undefined);
      setTemporary(result.data.temporaryPassword ?? null);
      setDone(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Modal title="Password reset" onClose={onClose} actions={<Button onClick={onClose}>Done</Button>}>
        {temporary ? (
          <>
            <p>
              Temporary password for {username}. It is shown only once; the user must change it at the next
              sign-in.
            </p>
            <p className="aut-secret" data-testid="temporary-password">
              {temporary}
            </p>
          </>
        ) : (
          <p>The password was changed. The user must change it at the next sign-in.</p>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      title={`Reset password for ${username}`}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={() => void Submit()}>
            {busy ? 'Resetting…' : chosen ? 'Set this password' : 'Generate temporary password'}
          </Button>
        </>
      }
    >
      <p>
        Existing sessions of this user are ended. Leave the field empty to generate a random temporary
        password.
      </p>
      {error ? <Banner kind="error">{error}</Banner> : null}
      <TextField
        label="New password (optional)"
        type="password"
        autoComplete="new-password"
        hint="At least 12 characters"
        value={chosen}
        onChange={(event) => setChosen(event.target.value)}
      />
    </Modal>
  );
}
