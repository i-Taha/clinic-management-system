import { useState } from 'react';
import { api, ApiError, Banner, Button, Modal, TextField } from '../../../shared/ui-kit';
import type { PatientDto } from './patient-api';

export interface DeactivateDialogProps {
  patient: PatientDto;
  onClose: () => void;
  onDone: (updated: PatientDto) => void;
}

/** Confirm dialog for deactivate (reason required) / reactivate (reason optional). Records are never deleted. */
export function DeactivateDialog({ patient, onClose, onDone }: DeactivateDialogProps) {
  const reactivating = !patient.isActive;
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const confirm = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    setFieldError(undefined);
    try {
      const body = reason.trim() === '' ? {} : { reason: reason.trim() };
      const result = await api.Post<PatientDto>(
        `/patients/${patient.id}/${reactivating ? 'reactivate' : 'deactivate'}`,
        body,
      );
      onDone(result.data);
    } catch (caught) {
      if (caught instanceof ApiError && caught.fieldErrors?.reason)
        setFieldError(caught.fieldErrors.reason[0]);
      else setError(caught instanceof ApiError ? caught.message : 'The change could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={reactivating ? 'Reactivate patient' : 'Deactivate patient'}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={reactivating ? 'primary' : 'danger'}
            onClick={() => void confirm()}
            disabled={busy}
          >
            {reactivating ? 'Reactivate' : 'Deactivate'}
          </Button>
        </>
      }
    >
      <p>
        {reactivating
          ? `${patient.mrn} will appear in searches and can be booked again.`
          : `${patient.mrn} will be hidden from default searches and cannot be booked. No data is deleted; you can reactivate later.`}
      </p>
      {error ? <Banner kind="error">{error}</Banner> : null}
      <TextField
        label={reactivating ? 'Reason (optional)' : 'Reason *'}
        hint="Do not enter clinical details"
        value={reason}
        error={fieldError}
        onChange={(event) => setReason(event.target.value)}
      />
    </Modal>
  );
}
