import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ApiError,
  Badge,
  Banner,
  Button,
  ConfirmDialog,
  SelectField,
  Skeleton,
  TextField,
} from '../../../shared/ui-kit';
import { ResetPasswordDialog } from './reset-password-dialog';
import { FormatDate, userApi, type RoleInfo, type UserInfo } from './user-api';

type Dialog = 'deactivate' | 'reset' | null;

/** US-AUT-003: user detail with edit form, deactivate/reactivate and password reset. */
export function UserDetailPage() {
  const { id = '' } = useParams();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [roleId, setRoleId] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const Apply = useCallback((next: UserInfo) => {
    setUser(next);
    setDisplayName(next.displayName);
    setRoleId(next.roleId);
    setSpecialty(next.staff?.specialty ?? '');
  }, []);

  useEffect(() => {
    userApi
      .get(id)
      .then((result) => Apply(result.data))
      .catch(() => setLoadFailed(true));
    userApi
      .roles()
      .then((result) => setRoles(result.data))
      .catch(() => setRoles([]));
  }, [id, Apply]);

  const Run = async (action: () => Promise<UserInfo>, success: string): Promise<void> => {
    setError(null);
    setMessage(null);
    try {
      Apply(await action());
      setMessage(success);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The action failed.');
    }
  };

  const Save = (event: FormEvent): void => {
    event.preventDefault();
    const body: Record<string, unknown> = { displayName: displayName.trim(), roleId };
    if (roleId === 'doctor') body.specialty = specialty.trim() === '' ? null : specialty.trim();
    void Run(async () => (await userApi.update(id, body)).data, 'Changes saved.');
  };

  if (loadFailed) return <Banner kind="error">This user could not be loaded.</Banner>;
  if (!user) return <Skeleton />;

  return (
    <section className="aut-page" aria-labelledby="aut-user-title">
      <div className="aut-page__header">
        <h1 id="aut-user-title">{user.displayName}</h1>
        <Link to="/users">Back to users</Link>
      </div>
      <p>
        <Badge kind={user.isActive ? 'success' : 'neutral'}>{user.isActive ? 'Active' : 'Deactivated'}</Badge>{' '}
        {user.isLocked ? <Badge kind="warning">Locked</Badge> : null} Username{' '}
        <strong>{user.username}</strong> · last sign-in {FormatDate(user.lastLoginAt)}
      </p>
      {message ? <Banner kind="success">{message}</Banner> : null}
      {error ? <Banner kind="error">{error}</Banner> : null}
      <form className="aut-form" onSubmit={Save} noValidate>
        <TextField
          label="Display name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <SelectField
          label="Role"
          value={roleId}
          options={roles.map((item) => ({ value: item.id, label: item.name }))}
          onChange={(e) => setRoleId(e.target.value)}
        />
        {roleId === 'doctor' ? (
          <TextField label="Specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
        ) : null}
        <div className="aut-actions">
          <Button type="submit">Save changes</Button>
        </div>
      </form>
      <h2>Account actions</h2>
      <div className="aut-actions">
        <Button variant="secondary" onClick={() => setDialog('reset')}>
          Reset password
        </Button>
        {user.isActive ? (
          <Button variant="danger" onClick={() => setDialog('deactivate')}>
            Deactivate
          </Button>
        ) : (
          <Button
            onClick={() => void Run(async () => (await userApi.activate(id)).data, 'User reactivated.')}
          >
            Reactivate
          </Button>
        )}
      </div>
      {dialog === 'deactivate' ? (
        <ConfirmDialog
          title="Deactivate this user?"
          message="The user is signed out immediately and cannot sign in again until reactivated. Records are kept."
          confirmLabel="Deactivate"
          destructive
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null);
            void Run(async () => (await userApi.deactivate(id)).data, 'User deactivated.');
          }}
        />
      ) : null}
      {dialog === 'reset' ? (
        <ResetPasswordDialog userId={user.id} username={user.username} onClose={() => setDialog(null)} />
      ) : null}
    </section>
  );
}
