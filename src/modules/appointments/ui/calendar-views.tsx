import { Badge, Button, EmptyState } from '../../../shared/ui-kit';
import { AppointmentActions } from './appointment-actions';
import type { AppointmentDto, DoctorOption, SlotDto } from './apt-api';
import { FormatDate, FormatTime, ShiftDate, StatusBadgeKind, StatusText } from './format';

interface RowActions {
  doctors: DoctorOption[];
  Has: (permission: string) => boolean;
  onChanged: () => void;
}

export interface DayViewProps extends RowActions {
  appointments: AppointmentDto[];
  freeSlots: SlotDto[];
  onBook: (slotStartAt: string) => void;
}

type DayRow = { kind: 'appointment'; at: string; appointment: AppointmentDto } | { kind: 'free'; at: string; slot: SlotDto };

/** Day view: appointments and bookable free slots of one doctor in time order. */
export function DayView({ appointments, freeSlots, onBook, doctors, Has, onChanged }: DayViewProps) {
  const rows: DayRow[] = [
    ...appointments.map((appointment): DayRow => ({ kind: 'appointment', at: appointment.startAt, appointment })),
    ...freeSlots.map((slot): DayRow => ({ kind: 'free', at: slot.startAt, slot })),
  ].sort((left, right) => left.at.localeCompare(right.at));
  if (rows.length === 0) {
    return <EmptyState title="Nothing scheduled" message="This doctor has no availability or appointments on this day." />;
  }
  return (
    <div className="cms-table-wrap">
      <table className="cms-table apt-day">
        <caption className="cms-visually-hidden">Appointments and free slots for the day</caption>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Patient</th>
            <th scope="col">Status</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) =>
            row.kind === 'free' ? (
              <tr key={`free-${row.at}`} className="apt-row--free">
                <td>{FormatTime(row.slot.startAt)}</td>
                <td className="apt-muted">Free slot</td>
                <td />
                <td>
                  {Has('appointments.book') ? (
                    <Button variant="ghost" onClick={() => onBook(row.slot.startAt)}>
                      Book
                    </Button>
                  ) : null}
                </td>
              </tr>
            ) : (
              <tr key={row.appointment.id} className={`apt-row--${row.appointment.status}`}>
                <td>{FormatTime(row.appointment.startAt)}</td>
                <td>
                  {row.appointment.patientName ?? 'Unknown patient'}
                  {row.appointment.type === 'walk_in' ? <span className="apt-muted"> (walk-in)</span> : null}
                  {row.appointment.patientInactive ? (
                    <>
                      {' '}
                      <Badge kind="warning">Patient deactivated</Badge>
                    </>
                  ) : null}
                </td>
                <td>
                  <Badge kind={StatusBadgeKind(row.appointment.status)}>{StatusText(row.appointment.status)}</Badge>
                </td>
                <td>
                  <AppointmentActions appointment={row.appointment} doctors={doctors} Has={Has} onChanged={onChanged} />
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

export interface WeekViewProps {
  weekStart: string;
  appointments: AppointmentDto[];
  onOpenDay: (date: string) => void;
}

/** Week view: seven columns (Monday first), compact entries; a day header opens the day view. */
export function WeekView({ weekStart, appointments, onOpenDay }: WeekViewProps) {
  const days = Array.from({ length: 7 }, (_unused, index) => ShiftDate(weekStart, index));
  return (
    <div className="apt-week" role="group" aria-label="Week calendar">
      {days.map((date) => {
        const dayAppointments = appointments.filter(
          (appointment) => new Date(appointment.startAt).toDateString() === new Date(`${date}T12:00:00`).toDateString(),
        );
        return (
          <section key={date} className="apt-week__day" aria-label={FormatDate(date)}>
            <button type="button" className="apt-week__head" onClick={() => onOpenDay(date)}>
              {FormatDate(date)}
            </button>
            {dayAppointments.length === 0 ? <p className="apt-muted">No appointments</p> : null}
            <ul className="apt-week__list">
              {dayAppointments.map((appointment) => (
                <li key={appointment.id} className={`apt-week__item apt-row--${appointment.status}`}>
                  <strong>{FormatTime(appointment.startAt)}</strong> {appointment.patientName ?? 'Patient'}
                  <span className="apt-muted"> {StatusText(appointment.status)}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
