import { useContext, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner, Button, SelectField, TextField, ToastContext } from '../../../shared/ui-kit';
import { ToFieldMessages, ToMessage } from './form-errors';
import { ListDoctors, StartVisit } from './vis-api';
import { useLoad } from './use-load';

interface StartVisitFormProps {
  initialAppointmentId?: string;
  initialPatientId?: string;
}

/** US-VIS-001: start a visit from a checked-in appointment, or a walk-in (patient id + doctor). */
export function StartVisitForm({ initialAppointmentId = '', initialPatientId = '' }: StartVisitFormProps) {
  const navigate = useNavigate();
  const toast = useContext(ToastContext);
  const doctors = useLoad(ListDoctors, 'doctors');
  const [mode, setMode] = useState<'appointment' | 'walkin'>(initialPatientId ? 'walkin' : 'appointment');
  const [appointmentId, setAppointmentId] = useState(initialAppointmentId);
  const [patientId, setPatientId] = useState(initialPatientId);
  const [doctorId, setDoctorId] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (mode === 'appointment' && !appointmentId.trim()) found.appointmentId = 'Appointment ID is required';
    if (mode === 'walkin' && !patientId.trim()) found.patientId = 'Patient ID is required';
    if (mode === 'walkin' && !doctorId) found.doctorId = 'Choose a doctor';
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    try {
      const visit = await StartVisit(mode === 'appointment' ? { appointmentId: appointmentId.trim() } : { patientId: patientId.trim(), doctorId });
      toast.Show('Visit started', 'success');
      navigate(`/visits/${visit.id}`);
    } catch (cause) {
      setErrors(ToFieldMessages(cause));
      setFormError(ToMessage(cause, 'Could not start the visit'));
    }
  }

  return (
    <form className="vis-start" onSubmit={(event) => void Submit(event)} noValidate aria-label="Start a visit">
      <h2>Start a visit</h2>
      {formError ? <Banner kind="error">{formError}</Banner> : null}
      <SelectField
        label="Start from"
        value={mode}
        options={[
          { value: 'appointment', label: 'Checked-in appointment' },
          { value: 'walkin', label: 'Walk-in (patient and doctor)' },
        ]}
        onChange={(event) => setMode(event.target.value as 'appointment' | 'walkin')}
      />
      {mode === 'appointment' ? (
        <TextField label="Appointment ID" value={appointmentId} error={errors.appointmentId} onChange={(event) => setAppointmentId(event.target.value)} />
      ) : (
        <>
          <TextField label="Patient ID" value={patientId} error={errors.patientId} onChange={(event) => setPatientId(event.target.value)} />
          <SelectField
            label="Doctor"
            value={doctorId}
            placeholder="Choose a doctor"
            error={errors.doctorId}
            options={(doctors.data ?? []).map((doctor) => ({ value: doctor.id, label: doctor.name }))}
            onChange={(event) => setDoctorId(event.target.value)}
          />
        </>
      )}
      <Button type="submit">Start visit</Button>
    </form>
  );
}
