import { useContext, useId, useState, type FormEvent } from 'react';
import { Banner, Button, TextField, ToastContext } from '../../../shared/ui-kit';
import { ToFieldMessages, ToMessage } from './form-errors';
import { UpdateVisit, type Visit } from './vis-api';

type ExamField = 'chiefComplaint' | 'history' | 'examination' | 'plan';

const FIELDS: Array<{ name: ExamField; label: string }> = [
  { name: 'chiefComplaint', label: 'Chief complaint' },
  { name: 'history', label: 'History' },
  { name: 'examination', label: 'Examination' },
  { name: 'plan', label: 'Plan' },
];

export const MAX_TEXT = 10_000;

export function TextArea({ label, value, error, disabled, onChange }: { label: string; value: string; error?: string; disabled?: boolean; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="cms-field">
      <label className="cms-field__label" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className="cms-input vis-textarea"
        rows={5}
        maxLength={MAX_TEXT}
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <span className="cms-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

interface ExamTabProps {
  visit: Visit;
  canWrite: boolean;
  onSaved: () => void;
}

/** Chief complaint, history, examination, plan and follow-up date (US-VIS-003). Doctors only; read-only otherwise. */
export function ExamTab({ visit, canWrite, onSaved }: ExamTabProps) {
  const toast = useContext(ToastContext);
  const [values, setValues] = useState<Record<ExamField, string>>({
    chiefComplaint: visit.chiefComplaint ?? '',
    history: visit.history ?? '',
    examination: visit.examination ?? '',
    plan: visit.plan ?? '',
  });
  const [followUp, setFollowUp] = useState(visit.followUpDate ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editable = canWrite && visit.status === 'open';

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      await UpdateVisit(visit.id, { ...values, followUpDate: followUp === '' ? null : followUp });
      toast.Show('Visit details saved', 'success');
      onSaved();
    } catch (cause) {
      setErrors(ToFieldMessages(cause));
      setFormError(ToMessage(cause, 'Could not save'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="vis-section" aria-labelledby="exam-heading">
      <h2 id="exam-heading">History and examination</h2>
      <form onSubmit={(event) => void Submit(event)} noValidate>
        {formError ? <Banner kind="error">{formError}</Banner> : null}
        {FIELDS.map((field) => (
          <TextArea
            key={field.name}
            label={field.label}
            value={values[field.name]}
            error={errors[field.name]}
            disabled={!editable}
            onChange={(value) => setValues({ ...values, [field.name]: value })}
          />
        ))}
        <TextField
          label="Follow-up date"
          type="date"
          value={followUp}
          disabled={!editable}
          error={errors.followUpDate}
          onChange={(event) => setFollowUp(event.target.value)}
        />
        {editable ? (
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        ) : (
          <p className="vis-muted">{visit.status === 'completed' ? 'This visit is completed and read-only.' : 'Only doctors can edit these fields.'}</p>
        )}
      </form>
    </section>
  );
}
