import { useContext, useState } from 'react';
import { Banner, Button, Modal, SelectField, TextField, ToastContext } from '../../../shared/ui-kit';
import { RegisterWalkIn, type DoctorOption, type PatientHit } from './apt-api';
import { ErrorText } from './format';
import { PatientPicker } from './patient-picker';

export interface WalkInDialogProps {
  doctors: DoctorOption[];
  defaultDoctorId: string;
  onClose: () => void;
  onDone: () => void;
}

/** Registers a walk-in: creates a Checked-in appointment and the next queue number (no availability check). */
export function WalkInDialog({ doctors, defaultDoctorId, onClose, onDone }: WalkInDialogProps) {
  const toast = useContext(ToastContext);
  const [patient, setPatient] = useState<PatientHit | null>(null);
  const [doctorId, setDoctorId] = useState(defaultDoctorId || doctors[0]?.id || '');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (): Promise<void> => {
    const found: Record<string, string> = {};
    if (!patient) found.patient = 'Choose a patient';
    if (!doctorId) found.doctor = 'Choose a doctor';
    setErrors(found);
    if (Object.keys(found).length > 0 || !patient) return;
    setBusy(true);
    setProblem(null);
    try {
      const entry = await RegisterWalkIn(patient.id, doctorId, reason || undefined);
      toast.Show(`Walk-in registered, queue number ${entry.queueNumber ?? ''}`, 'success');
      onDone();
    } catch (caught) {
      setProblem(ErrorText(caught, 'Could not register the walk-in.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Register walk-in"
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={() => void submit()}>
            Add to queue
          </Button>
        </>
      }
    >
      {problem ? <Banner kind="error">{problem}</Banner> : null}
      <PatientPicker selected={patient} onSelect={setPatient} error={errors.patient} />
      <SelectField
        label="Doctor"
        value={doctorId}
        error={errors.doctor}
        options={doctors.map((doctor) => ({ value: doctor.id, label: doctor.name }))}
        onChange={(event) => setDoctorId(event.target.value)}
      />
      <TextField
        label="Reason for visit (optional)"
        hint="Kept encrypted. Keep it short."
        maxLength={500}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
    </Modal>
  );
}
