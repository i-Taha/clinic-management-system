import { useContext, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, Banner, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import { LoadPatient, type PatientDto } from './patient-api';
import { PatientForm } from './patient-form';
import { FromPatient, ToChangedBody, type FormValues } from './patient-form-values';
import { PatientPaths } from './paths';

/** Edit form (US-PAT-003). Sends only changed fields plus the version token so stale edits are refused. */
export function EditPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useContext(ToastContext);
  const [patient, setPatient] = useState<PatientDto | null>(null);
  const [original, setOriginal] = useState<FormValues | null>(null);
  const [values, setValues] = useState<FormValues | null>(null);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string[]> | undefined>();
  const [banner, setBanner] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    LoadPatient(id)
      .then((loaded) => {
        setPatient(loaded);
        setOriginal(FromPatient(loaded));
        setValues(FromPatient(loaded));
      })
      .catch((caught: unknown) =>
        setLoadError(caught instanceof ApiError ? caught.message : 'Could not load the patient.'),
      );
  }, [id]);

  if (loadError) return <Banner kind="error">{loadError}</Banner>;
  if (!patient || !values || !original) return <Skeleton lines={6} />;
  if (patient.view !== 'full') {
    return (
      <Banner kind="warning" title="Editing not available">
        Your role can see only a masked view of this patient, so it cannot edit the record.
      </Banner>
    );
  }

  const submit = async (): Promise<void> => {
    const changes = ToChangedBody(values, original);
    if (Object.keys(changes).length === 0) {
      setBanner('Nothing was changed.');
      return;
    }
    setBusy(true);
    setBanner(null);
    setErrors(undefined);
    try {
      const body: Record<string, unknown> = { ...changes, expectedUpdatedAt: patient.updatedAt };
      if (reason.trim() !== '') body.reason = reason.trim();
      await api.Patch(`/patients/${id}`, body);
      toast.Show('Patient updated', 'success');
      navigate(PatientPaths.detail(id));
    } catch (caught) {
      if (caught instanceof ApiError && caught.fieldErrors) setErrors(caught.fieldErrors);
      setBanner(
        caught instanceof ApiError && caught.code === 'CONFLICT'
          ? 'Someone else changed this patient while you were editing. Reload the page to see their changes; nothing was overwritten.'
          : caught instanceof ApiError
            ? caught.message
            : 'Could not save the changes.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="pat-page">
      <h1>Edit patient {patient.mrn}</h1>
      <p className="pat-muted">
        The MRN cannot be changed. Changes are recorded in the patient history (field names only).
      </p>
      {banner ? <Banner kind="error">{banner}</Banner> : null}
      <PatientForm
        values={values}
        errors={errors}
        submitting={busy}
        submitLabel="Save changes"
        today={today}
        onChange={setValues}
        onSubmit={() => void submit()}
        onCancel={() => navigate(PatientPaths.detail(id))}
      >
        <TextField
          label="Reason for change (optional)"
          hint="Do not enter clinical details"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={errors?.reason?.[0]}
        />
      </PatientForm>
    </section>
  );
}
