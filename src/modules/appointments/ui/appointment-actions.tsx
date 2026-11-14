import { useContext, useState } from 'react';
import { Button, ConfirmDialog, ToastContext } from '../../../shared/ui-kit';
import { CheckInAppointment, MarkNoShow, type AppointmentDto, type DoctorOption } from './apt-api';
import { BookingDialog } from './booking-dialog';
import { CancelDialog } from './cancel-dialog';
import { ToLocalDate } from '../types/time-utils';
import { ErrorText } from './format';

export interface AppointmentActionsProps {
  appointment: AppointmentDto;
  doctors: DoctorOption[];
  Has: (permission: string) => boolean;
  onChanged: () => void;
}

type Pending = 'cancel' | 'reschedule' | 'no-show' | null;

/** Row actions allowed for the appointment's status and the user's permissions (the server enforces both again). */
export function AppointmentActions({ appointment, doctors, Has, onChanged }: AppointmentActionsProps) {
  const toast = useContext(ToastContext);
  const [pending, setPending] = useState<Pending>(null);
  const isScheduled = appointment.status === 'scheduled';

  const run = async (work: () => Promise<unknown>, success: string): Promise<void> => {
    try {
      await work();
      toast.Show(success, 'success');
      onChanged();
    } catch (caught) {
      toast.Show(ErrorText(caught, 'The action failed.'), 'error');
    }
  };

  if (!isScheduled) return null;
  const done = (): void => {
    setPending(null);
    onChanged();
  };
  return (
    <div className="apt-actions">
      {Has('queue.manage') ? (
        <Button variant="secondary" onClick={() => void run(() => CheckInAppointment(appointment.id), 'Patient checked in')}>
          Check in
        </Button>
      ) : null}
      {Has('appointments.book') ? (
        <Button variant="ghost" onClick={() => setPending('reschedule')}>
          Reschedule
        </Button>
      ) : null}
      {Has('appointments.cancel') ? (
        <Button variant="ghost" onClick={() => setPending('cancel')}>
          Cancel
        </Button>
      ) : null}
      {Has('queue.manage') ? (
        <Button variant="ghost" onClick={() => setPending('no-show')}>
          No-show
        </Button>
      ) : null}
      {pending === 'cancel' ? <CancelDialog appointment={appointment} onClose={() => setPending(null)} onDone={done} /> : null}
      {pending === 'reschedule' ? (
        <BookingDialog
          doctors={doctors}
          doctorId={appointment.doctorId}
          date={ToLocalDate(new Date(appointment.startAt))}
          reschedule={appointment}
          onClose={() => setPending(null)}
          onDone={done}
        />
      ) : null}
      {pending === 'no-show' ? (
        <ConfirmDialog
          title="Mark as no-show"
          message="Mark this appointment as a no-show? This can only be done after the start time and cannot be undone."
          confirmLabel="Mark no-show"
          destructive
          onCancel={() => setPending(null)}
          onConfirm={() => {
            setPending(null);
            void run(() => MarkNoShow(appointment.id), 'Marked as no-show');
          }}
        />
      ) : null}
    </div>
  );
}
