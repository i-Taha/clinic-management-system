import { useContext, useState } from 'react';
import { Banner, Button, Modal, TextField, ToastContext } from '../../../shared/ui-kit';
import { CancelAppointment, type AppointmentDto } from './apt-api';
import { ErrorText, FormatDateTime } from './format';

export interface CancelDialogProps {
  appointment: AppointmentDto;
  onClose: () => void;
  onDone: () => void;
}

/** Cancellation needs a reason (BR-APT-05); the record is kept. */
export function CancelDialog({ appointment, onClose, onDone }: CancelDialogProps) {
  const toast = useContext(ToastContext);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const confirm = async (): Promise<void> => {
    if (reason.trim() === '') {
      setError('A cancellation reason is required');
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await CancelAppointment(appointment.id, reason.trim());
      toast.Show('Appointment cancelled', 'success');
      onDone();
    } catch (caught) {
      setProblem(ErrorText(caught, 'Could not cancel the appointment.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Cancel appointment"
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Keep appointment
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => void confirm()}>
            Cancel appointment
          </Button>
        </>
      }
    >
      {problem ? <Banner kind="error">{problem}</Banner> : null}
      <p>
        {appointment.patientName ?? 'Patient'} with {appointment.doctorName ?? 'the doctor'},{' '}
        {FormatDateTime(appointment.startAt)}. The appointment stays in the record as Cancelled.
      </p>
      <TextField
        label="Reason for cancelling"
        hint="Do not enter clinical details."
        maxLength={500}
        value={reason}
        error={error}
        onChange={(event) => {
          setReason(event.target.value);
          setError(undefined);
        }}
      />
    </Modal>
  );
}
