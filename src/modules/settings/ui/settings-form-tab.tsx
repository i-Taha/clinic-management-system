import { useContext, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, Banner, Button, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import type { SettingGroup, SettingItem } from '../types/settings-types';
import { ErrorMessage, useApiResource } from './use-api-resource';
import { WorkingHoursEditor, type WorkingHours } from './working-hours-editor';

interface SettingsResponse {
  items: SettingItem[];
}

type FormValue = string | boolean;

function ToFormValue(item: SettingItem): FormValue {
  return typeof item.value === 'boolean' ? item.value : String(item.value ?? '');
}

function ToPayloadValue(item: SettingItem, value: FormValue): unknown {
  if (item.valueType === 'integer') return value === '' ? Number.NaN : Number(value);
  return value;
}

export function LabelFor(key: string): string {
  const name = key.split('.').slice(1).join('.');
  return name.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase());
}

export interface SettingsFormTabProps {
  groups: SettingGroup[];
  title: string;
}

/** Edits every setting of the given groups. Only changed values are sent; field errors from the server show inline. */
export function SettingsFormTab({ groups, title }: SettingsFormTabProps) {
  const toast = useContext(ToastContext);
  const resource = useApiResource<SettingsResponse>('/settings');
  const [values, setValues] = useState<Record<string, FormValue>>({});
  const [hours, setHours] = useState<WorkingHours | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const all = resource.data?.items ?? [];
  const items = all.filter((item) => groups.includes(item.group));

  useEffect(() => {
    const loaded = resource.data?.items ?? [];
    setValues(Object.fromEntries(loaded.map((item) => [item.key, ToFormValue(item)])));
    setHours(
      (loaded.find((item) => item.key === 'clinic.workingHours')?.value as WorkingHours | undefined) ?? null,
    );
  }, [resource.data]);

  function CollectChanges(): Record<string, unknown> {
    const payload: Record<string, unknown> = {};
    for (const item of items) {
      if (item.key === 'clinic.workingHours') {
        if (hours && JSON.stringify(hours) !== JSON.stringify(item.value)) payload[item.key] = hours;
        continue;
      }
      const next = values[item.key];
      if (next !== undefined && next !== ToFormValue(item)) payload[item.key] = ToPayloadValue(item, next);
    }
    return payload;
  }

  async function Save(event: FormEvent): Promise<void> {
    event.preventDefault();
    const payload = CollectChanges();
    if (Object.keys(payload).length === 0) {
      toast.Show('Nothing to save.', 'info');
      return;
    }
    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      await api.Put('/settings', payload);
      toast.Show('Settings saved.', 'success');
      resource.Reload();
    } catch (failure) {
      if (failure instanceof ApiError && failure.fieldErrors) setErrors(failure.fieldErrors);
      setFormError(ErrorMessage(failure, 'The settings could not be saved.'));
    } finally {
      setSaving(false);
    }
  }

  if (resource.loading && !resource.data) return <Skeleton lines={5} />;
  if (resource.error) return <Banner kind="error">{resource.error}</Banner>;

  return (
    <form className="set-form" onSubmit={(event) => void Save(event)} noValidate>
      <h2 className="set-section-title">{title}</h2>
      {formError ? <Banner kind="error">{formError}</Banner> : null}
      {items.map((item) => (
        <FieldFor
          key={item.key}
          item={item}
          value={values[item.key] ?? ''}
          error={errors[item.key]?.join('; ')}
          hours={hours}
          onHours={setHours}
          onChange={(next) => setValues((current) => ({ ...current, [item.key]: next }))}
        />
      ))}
      <Button type="submit" disabled={saving}>
        {saving ? 'Saving...' : 'Save changes'}
      </Button>
    </form>
  );
}

interface FieldForProps {
  item: SettingItem;
  value: FormValue;
  error: string | undefined;
  hours: WorkingHours | null;
  onHours: (next: WorkingHours) => void;
  onChange: (next: FormValue) => void;
}

function FieldFor({ item, value, error, hours, onHours, onChange }: FieldForProps) {
  const hint = [item.description, item.note].filter(Boolean).join(' ');
  if (item.key === 'clinic.workingHours') {
    return hours ? <WorkingHoursEditor value={hours} onChange={onHours} error={error} /> : null;
  }
  if (item.valueType === 'boolean') {
    return (
      <div className="set-check">
        <label>
          <input
            type="checkbox"
            checked={value === true}
            onChange={(event) => onChange(event.target.checked)}
          />{' '}
          {LabelFor(item.key)}
        </label>
        <span className="cms-field__hint">{hint}</span>
      </div>
    );
  }
  return (
    <TextField
      label={LabelFor(item.key)}
      hint={hint}
      error={error}
      type={item.valueType === 'integer' ? 'number' : 'text'}
      value={String(value)}
      readOnly={item.key === 'billing.currency'}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
