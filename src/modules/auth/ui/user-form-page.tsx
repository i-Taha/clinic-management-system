import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, Banner, Button, SelectField, TextField } from '../../../shared/ui-kit';
import { userApi, type RoleInfo, type UserFormValues } from './user-api';

const EMPTY: UserFormValues = {
  username: '',
  displayName: '',
  roleId: '',
  initialPassword: '',
  specialty: '',
  licenseNumber: '',
};

function Validate(values: UserFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const username = values.username.trim();
  if (username.length < 3 || username.length > 32) errors.username = 'Use 3 to 32 characters.';
  else if (!/^[A-Za-z0-9._-]+$/.test(username))
    errors.username = 'Letters, digits, dot, underscore and hyphen only.';
  if (!values.displayName.trim()) errors.displayName = 'This field is required.';
  if (!values.roleId) errors.roleId = 'Choose a role.';
  if (values.initialPassword.length < 12) errors.initialPassword = 'Use at least 12 characters.';
  return errors;
}

/** US-AUT-003: create a user (doctors also get a staff profile with specialty). */
export function UserFormPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState<UserFormValues>(EMPTY);
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    userApi
      .roles()
      .then((result) => setRoles(result.data))
      .catch(() => setFormError('Could not load roles.'));
  }, []);

  const Field = (field: keyof UserFormValues) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const Submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setFormError(null);
    const found = Validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      const created = await userApi.create(values);
      navigate(`/users/${created.data.id}`);
    } catch (caught) {
      if (caught instanceof ApiError) {
        const fields = caught.fieldErrors ?? {};
        setErrors(
          Object.fromEntries(Object.entries(fields).map(([key, messages]) => [key, messages.join(' ')])),
        );
        setFormError(caught.message);
      } else setFormError('Could not create the user.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="aut-page" aria-labelledby="aut-new-title">
      <h1 id="aut-new-title">Add user</h1>
      <form className="aut-form" onSubmit={(event) => void Submit(event)} noValidate>
        {formError ? <Banner kind="error">{formError}</Banner> : null}
        <TextField
          label="Username"
          value={values.username}
          error={errors.username}
          autoComplete="off"
          onChange={(e) => Field('username')(e.target.value)}
        />
        <TextField
          label="Display name"
          value={values.displayName}
          error={errors.displayName}
          onChange={(e) => Field('displayName')(e.target.value)}
        />
        <SelectField
          label="Role"
          value={values.roleId}
          placeholder="Choose a role"
          error={errors.roleId}
          options={roles.map((item) => ({ value: item.id, label: item.name }))}
          onChange={(e) => Field('roleId')(e.target.value)}
        />
        {values.roleId === 'doctor' ? (
          <TextField
            label="Specialty"
            value={values.specialty}
            onChange={(e) => Field('specialty')(e.target.value)}
          />
        ) : null}
        <TextField
          label="Licence number (staff data)"
          value={values.licenseNumber}
          onChange={(e) => Field('licenseNumber')(e.target.value)}
        />
        <TextField
          label="Temporary password"
          type="password"
          autoComplete="new-password"
          hint="At least 12 characters. The user should change it after the first sign-in."
          value={values.initialPassword}
          error={errors.initialPassword ?? errors.newPassword}
          onChange={(e) => Field('initialPassword')(e.target.value)}
        />
        <div className="aut-actions">
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Create user'}
          </Button>
          <Link className="cms-btn cms-btn--secondary" to="/users">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}
