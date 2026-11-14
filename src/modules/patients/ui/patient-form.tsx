import { useId, type FormEvent, type ReactNode } from 'react';
import { Button, SelectField, TextField, type SelectOption } from '../../../shared/ui-kit';
import { FieldError, type FormValues } from './patient-form-values';

const SEX_OPTIONS: SelectOption[] = [
  { value: 'F', label: 'Female' },
  { value: 'M', label: 'Male' },
  { value: 'X', label: 'Another / non-binary' },
  { value: 'U', label: 'Unknown' },
];

const BLOOD_OPTIONS: SelectOption[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((value) => ({
  value,
  label: value,
}));

interface FieldSpec {
  field: keyof FormValues;
  label: string;
  /** Server field name used to find the validation message. */
  errorKey: string;
  type?: string;
  hint?: string;
  options?: SelectOption[];
  placeholder?: string;
  maxLength?: number;
}

const SECTIONS: Array<{ title: string; fields: FieldSpec[] }> = [
  {
    title: 'Identity',
    fields: [
      { field: 'firstName', label: 'First name *', errorKey: 'firstName' },
      { field: 'lastName', label: 'Last name *', errorKey: 'lastName' },
      { field: 'birthDate', label: 'Date of birth *', errorKey: 'birthDate', type: 'date' },
      { field: 'sex', label: 'Sex *', errorKey: 'sex', options: SEX_OPTIONS, placeholder: 'Select' },
      {
        field: 'bloodGroup',
        label: 'Blood group',
        errorKey: 'bloodGroup',
        options: BLOOD_OPTIONS,
        placeholder: 'Not recorded',
      },
    ],
  },
  {
    title: 'Contact',
    fields: [
      { field: 'phone', label: 'Phone *', errorKey: 'phone', type: 'tel', hint: '10-digit US number' },
      { field: 'email', label: 'Email', errorKey: 'email', type: 'email' },
      { field: 'address', label: 'Address', errorKey: 'address' },
      { field: 'city', label: 'City', errorKey: 'city' },
      { field: 'state', label: 'State', errorKey: 'state', hint: '2-letter code', maxLength: 2 },
      { field: 'postalCode', label: 'ZIP code', errorKey: 'postalCode' },
    ],
  },
  {
    title: 'Emergency contact',
    fields: [
      { field: 'emergencyName', label: 'Contact name', errorKey: 'emergencyContact.name' },
      { field: 'emergencyPhone', label: 'Contact phone', errorKey: 'emergencyContact.phone', type: 'tel' },
    ],
  },
];

export interface PatientFormProps {
  values: FormValues;
  errors?: Record<string, string[]>;
  submitting: boolean;
  submitLabel: string;
  today: string;
  onChange: (next: FormValues) => void;
  onSubmit: () => void;
  onCancel: () => void;
  /** Extra sections rendered above the buttons (privacy notice, edit reason, ...). */
  children?: ReactNode;
}

function FieldInput(props: { spec: FieldSpec; props: PatientFormProps }) {
  const { spec, props: form } = props;
  const common = {
    label: spec.label,
    value: form.values[spec.field],
    error: FieldError(form.errors, spec.errorKey),
    onChange: (event: { target: { value: string } }) =>
      form.onChange({ ...form.values, [spec.field]: event.target.value }),
  };
  if (spec.options) {
    return <SelectField {...common} options={spec.options} placeholder={spec.placeholder} />;
  }
  return (
    <TextField
      {...common}
      type={spec.type}
      hint={spec.hint}
      maxLength={spec.maxLength}
      max={spec.type === 'date' ? form.today : undefined}
      autoComplete="off"
    />
  );
}

function NotesField({ form }: { form: PatientFormProps }) {
  const id = useId();
  const error = FieldError(form.errors, 'notes');
  return (
    <div className="cms-field">
      <label className="cms-field__label" htmlFor={id}>
        Administrative notes
      </label>
      <textarea
        id={id}
        className="cms-input pat-textarea"
        rows={3}
        value={form.values.notes}
        onChange={(event) => form.onChange({ ...form.values, notes: event.target.value })}
        aria-invalid={error ? true : undefined}
      />
      {error ? (
        <span className="cms-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** Shared demographic form for registration and edit. Server-side validation messages are shown inline. */
export function PatientForm(props: PatientFormProps) {
  const { submitting, submitLabel, onSubmit, onCancel, children } = props;
  const handleSubmit = (event: FormEvent): void => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form className="pat-form" onSubmit={handleSubmit} noValidate>
      {SECTIONS.map((section) => (
        <fieldset key={section.title} className="pat-fieldset" disabled={submitting}>
          <legend>{section.title}</legend>
          <div className="pat-grid">
            {section.fields.map((spec) => (
              <FieldInput key={spec.field} spec={spec} props={props} />
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset className="pat-fieldset" disabled={submitting}>
        <legend>Notes</legend>
        <NotesField form={props} />
      </fieldset>
      {children}
      <div className="pat-actions">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
