import { useContext, useEffect, useState } from 'react';
import { ApiError, Banner, Button, Modal, SelectField, TextField, ToastContext } from '../../../shared/ui-kit';
import {
  BookAppointment,
  LoadSlots,
  RescheduleAppointment,
  type AppointmentDto,
  type DoctorOption,
  type PatientHit,
  type SlotDto,
} from './apt-api';
import { ErrorText, FormatDateTime, FormatTime, TodayDate } from './format';
import { PatientPicker } from './patient-picker';

export interface BookingDialogProps {
  doctors: DoctorOption[];
  /** Pre-selected doctor, date and slot (from the calendar). */
  doctorId: string;
  date: string;
  slotStartAt?: string;
  /** When set the dialog reschedules this appointment instead of booking a new one. */
  reschedule?: AppointmentDto;
  onClose: () => void;
  onDone: () => void;
}

/** Booking / reschedule dialog: patient search, doctor, date, free slot picker (only free slots are offered). */
export function BookingDialog(props: BookingDialogProps) {
  const { doctors, reschedule, onClose, onDone } = props;
  const toast = useContext(ToastContext);
  const [patient, setPatient] = useState<PatientHit | null>(null);
  const [doctorId, setDoctorId] = useState(reschedule?.doctorId ?? props.doctorId);
  const [date, setDate] = useState(props.date);
  const [slots, setSlots] = useState<SlotDto[] | null>(null);
  const [startAt, setStartAt] = useState(props.slotStartAt ?? '');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!doctorId) return;
    let cancelled = false;
    setSlots(null);
    LoadSlots(doctorId, date)
      .then((loaded) => !cancelled && setSlots(loaded))
      .catch((caught: unknown) => {
        if (cancelled) return;
        setSlots([]);
        setProblem(ErrorText(caught, 'Could not load free slots.'));
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, date]);

  const submit = async (): Promise<void> => {
    const found: Record<string, string> = {};
    if (!reschedule && !patient) found.patient = 'Choose a patient';
    if (!startAt) found.slot = 'Choose a time slot';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    setProblem(null);
    try {
      if (reschedule) await RescheduleAppointment(reschedule.id, startAt, doctorId);
      else await BookAppointment({ patientId: (patient as PatientHit).id, doctorId, startAt, reason: reason || undefined });
      toast.Show(reschedule ? 'Appointment rescheduled' : 'Appointment booked', 'success');
      onDone();
    } catch (caught) {
      setProblem(ErrorText(caught, 'Could not save the appointment.'));
      if (caught instanceof ApiError && caught.code === 'SLOT_CONFLICT') setStartAt('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={reschedule ? 'Reschedule appointment' : 'Book appointment'}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={() => void submit()}>
            {reschedule ? 'Reschedule' : 'Book'}
          </Button>
        </>
      }
    >
      {problem ? <Banner kind="error">{problem}</Banner> : null}
      {reschedule ? (
        <p className="apt-muted">
          Moving the appointment of {reschedule.patientName ?? 'the patient'} from {FormatDateTime(reschedule.startAt)}.
        </p>
      ) : (
        <PatientPicker selected={patient} onSelect={setPatient} error={errors.patient} />
      )}
      <div className="apt-form-row">
        <SelectField
          label="Doctor"
          value={doctorId}
          options={doctors.map((doctor) => ({ value: doctor.id, label: doctor.name }))}
          onChange={(event) => {
            setDoctorId(event.target.value);
            setStartAt('');
          }}
        />
        <TextField
          label="Date"
          type="date"
          min={TodayDate()}
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setStartAt('');
          }}
        />
      </div>
      <fieldset className="apt-slots">
        <legend>Free slots</legend>
        {slots === null ? <p className="apt-muted">Loading slots...</p> : null}
        {slots && slots.length === 0 ? (
          <p className="apt-muted">No free slots for this doctor on this day. Try another date.</p>
        ) : null}
        <div className="apt-slot-grid">
          {(slots ?? []).map((slot) => (
            <label key={slot.startAt} className={`apt-slot${startAt === slot.startAt ? ' apt-slot--on' : ''}`}>
              <input
                type="radio"
                name="slot"
                value={slot.startAt}
                checked={startAt === slot.startAt}
                onChange={() => setStartAt(slot.startAt)}
              />
              {FormatTime(slot.startAt)}
            </label>
          ))}
        </div>
        {errors.slot ? (
          <span className="cms-field__error" role="alert">
            {errors.slot}
          </span>
        ) : null}
      </fieldset>
      {reschedule ? null : (
        <TextField
          label="Reason for visit (optional)"
          hint="Kept encrypted. Keep it short."
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      )}
    </Modal>
  );
}
