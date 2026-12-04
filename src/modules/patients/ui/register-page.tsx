import { useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, Banner, Button, SelectField, TextField, ToastContext } from '../../../shared/ui-kit';
import type { DuplicateMatch, PatientDto, PrivacyNoticeInfo } from './patient-api';
import { LoadPrivacyNotice } from './patient-api';
import { PatientForm } from './patient-form';
import {
  EMPTY_VALUES,
  MergeFieldErrors,
  MissingRequiredErrors,
  ToBody,
  type FormValues,
} from './patient-form-values';
import { PatientPaths } from './paths';

const METHOD_OPTIONS = [
  { value: 'in_person', label: 'In person' },
  { value: 'written', label: 'Written' },
  { value: 'electronic', label: 'Electronic' },
];

const REASON_LABELS: Record<string, string> = {
  nameAndBirthDate: 'same last name and date of birth',
  phone: 'same phone number',
};

function DuplicateWarning(props: {
  matches: DuplicateMatch[];
  reason: string;
  error?: string;
  busy: boolean;
  onReason: (value: string) => void;
  onContinue: () => void;
  onDismiss: () => void;
}) {
  const { matches, reason, error, busy, onReason, onContinue, onDismiss } = props;
  return (
    <Banner kind="warning" title="Possible duplicate patient">
      <p>These existing records look like the patient you are registering:</p>
      <ul className="pat-list">
        {matches.map((match) => (
          <li key={match.patient.id}>
            <Link to={PatientPaths.detail(match.patient.id)}>
              {match.patient.mrn} - {match.patient.lastName}, {match.patient.firstName}
            </Link>{' '}
            ({match.reasons.map((item) => REASON_LABELS[item] ?? item).join(', ')})
          </li>
        ))}
      </ul>
      <TextField
        label="Reason for registering anyway *"
        value={reason}
        error={error}
        onChange={(event) => onReason(event.target.value)}
        hint="Do not enter clinical details"
      />
      <div className="pat-actions">
        <Button variant="danger" onClick={onContinue} disabled={busy}>
          Register as a new patient anyway
        </Button>
        <Button variant="secondary" onClick={onDismiss} disabled={busy}>
          Go back and edit
        </Button>
      </div>
    </Banner>
  );
}

/** Registration form (US-PAT-001) with duplicate warning (US-PAT-004) and privacy-notice acknowledgment (US-PAT-007). */
export function RegisterPage() {
  const navigate = useNavigate();
  const toast = useContext(ToastContext);
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<Record<string, string[]> | undefined>();
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<DuplicateMatch[]>([]);
  const [duplicateReason, setDuplicateReason] = useState('');
  const [notice, setNotice] = useState<PrivacyNoticeInfo | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [noticeVersion, setNoticeVersion] = useState('');
  const [method, setMethod] = useState('in_person');
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    LoadPrivacyNotice()
      .then((info) => {
        setNotice(info);
        setNoticeVersion(info.version);
      })
      .catch(() => setNotice(null));
  }, []);

  const create = async (confirmed: boolean): Promise<void> => {
    const body: Record<string, unknown> = ToBody(values);
    if (acknowledged) body.privacyNoticeAck = { documentVersion: noticeVersion.trim(), method };
    if (confirmed)
      Object.assign(body, { confirmNotDuplicate: true, duplicateReason: duplicateReason.trim() });
    const created = await api.Post<PatientDto>('/patients', body);
    toast.Show(`Patient registered (${created.data.mrn})`, 'success');
    navigate(PatientPaths.detail(created.data.id));
  };

  const submit = async (confirmed: boolean): Promise<void> => {
    setBusy(true);
    setBanner(null);
    setErrors(undefined);
    try {
      if (!confirmed) {
        const check = await api.Post<DuplicateMatch[]>('/patients/duplicate-check', {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          birthDate: values.birthDate,
          phone: values.phone.trim(),
        });
        if (check.data.length > 0) {
          setMatches(check.data);
          return;
        }
      }
      await create(confirmed);
    } catch (caught) {
      if (caught instanceof ApiError && caught.fieldErrors)
        setErrors(MergeFieldErrors(caught.fieldErrors, MissingRequiredErrors(values)));
      if (caught instanceof ApiError && caught.code === 'DUPLICATE_PATIENT')
        setBanner('A possible duplicate exists. Check again.');
      else setBanner(caught instanceof ApiError ? caught.message : 'Could not register the patient.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="pat-page">
      <h1>Register patient</h1>
      <p className="pat-muted">Fields marked * are required. The MRN is assigned automatically.</p>
      {banner ? <Banner kind="error">{banner}</Banner> : null}
      {matches.length > 0 ? (
        <DuplicateWarning
          matches={matches}
          reason={duplicateReason}
          error={errors?.duplicateReason?.[0]}
          busy={busy}
          onReason={setDuplicateReason}
          onContinue={() => void submit(true)}
          onDismiss={() => setMatches([])}
        />
      ) : null}
      <PatientForm
        values={values}
        errors={errors}
        submitting={busy}
        submitLabel="Register patient"
        today={today}
        onChange={setValues}
        onSubmit={() => void submit(false)}
        onCancel={() => navigate(PatientPaths.list)}
      >
        <fieldset className="pat-fieldset">
          <legend>Privacy notice</legend>
          {notice && !notice.configured ? (
            <Banner kind="info">
              The clinic has not supplied its privacy notice text yet (Settings). You can still record the
              version you gave the patient.
            </Banner>
          ) : null}
          {notice?.configured ? <p className="pat-notice-text">{notice.text}</p> : null}
          <label className="pat-check">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.target.checked)}
            />
            Patient acknowledged the privacy notice
          </label>
          {acknowledged ? (
            <div className="pat-grid">
              <TextField
                label="Notice version *"
                value={noticeVersion}
                onChange={(event) => setNoticeVersion(event.target.value)}
                error={errors?.['privacyNoticeAck.documentVersion']?.[0]}
              />
              <SelectField
                label="How was it acknowledged?"
                options={METHOD_OPTIONS}
                value={method}
                onChange={(event) => setMethod(event.target.value)}
              />
            </div>
          ) : (
            <p className="pat-muted">
              Not recording an acknowledgment now; a banner will remind staff on the patient record.
            </p>
          )}
        </fieldset>
      </PatientForm>
    </section>
  );
}
