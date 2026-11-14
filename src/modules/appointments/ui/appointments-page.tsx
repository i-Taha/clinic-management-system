import { useCallback, useEffect, useState } from 'react';
import { Banner, Button, SelectField, Skeleton, TextField } from '../../../shared/ui-kit';
import {
  LoadAppointments,
  LoadDoctors,
  LoadSlots,
  usePermissions,
  type AppointmentDto,
  type DoctorOption,
  type SlotDto,
} from './apt-api';
import { BookingDialog } from './booking-dialog';
import { DayView, WeekView } from './calendar-views';
import { ErrorText, FormatDate, ShiftDate, TodayDate, WeekStart } from './format';

type ViewMode = 'day' | 'week';

interface CalendarData {
  appointments: AppointmentDto[];
  freeSlots: SlotDto[];
  /** Rows that exist but were not loaded (safety bound); 0 when everything is shown. */
  notShown: number;
}

/** Calendar (day / week) per doctor with booking, reschedule, cancel, check-in and no-show. */
export function AppointmentsPage() {
  const { Has } = usePermissions();
  const [doctors, setDoctors] = useState<DoctorOption[] | null>(null);
  const [doctorId, setDoctorId] = useState('');
  const [mode, setMode] = useState<ViewMode>('day');
  const [date, setDate] = useState(TodayDate());
  const [data, setData] = useState<CalendarData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<{ slotStartAt?: string } | null>(null);

  useEffect(() => {
    LoadDoctors()
      .then((loaded) => {
        setDoctors(loaded);
        setDoctorId((current) => current || (loaded[0]?.id ?? ''));
      })
      .catch((caught: unknown) => setError(ErrorText(caught, 'Could not load doctors.')));
  }, []);

  const load = useCallback(async () => {
    if (!doctorId) return;
    setError(null);
    try {
      if (mode === 'day') {
        const [loaded, freeSlots] = await Promise.all([LoadAppointments({ date, doctorId }), LoadSlots(doctorId, date)]);
        setData({ appointments: loaded.rows, freeSlots, notShown: loaded.total - loaded.rows.length });
      } else {
        const start = WeekStart(date);
        const loaded = await LoadAppointments({ from: start, to: ShiftDate(start, 6), doctorId });
        setData({ appointments: loaded.rows, freeSlots: [], notShown: loaded.total - loaded.rows.length });
      }
    } catch (caught) {
      setData(null);
      setError(ErrorText(caught, 'Could not load the calendar.'));
    }
  }, [doctorId, mode, date]);

  useEffect(() => {
    setData(null);
    void load();
  }, [load]);

  const step = mode === 'day' ? 1 : 7;
  const heading = mode === 'day' ? FormatDate(date) : `Week of ${FormatDate(WeekStart(date))}`;

  return (
    <section className="apt-page">
      <div className="apt-page__header">
        <h1>Appointments</h1>
        {Has('appointments.book') && doctorId ? (
          <Button onClick={() => setBooking({})}>Book appointment</Button>
        ) : null}
      </div>
      <div className="apt-toolbar">
        <SelectField
          label="Doctor"
          value={doctorId}
          options={(doctors ?? []).map((doctor) => ({ value: doctor.id, label: doctor.name }))}
          onChange={(event) => setDoctorId(event.target.value)}
        />
        <SelectField
          label="View"
          value={mode}
          options={[
            { value: 'day', label: 'Day' },
            { value: 'week', label: 'Week' },
          ]}
          onChange={(event) => setMode(event.target.value as ViewMode)}
        />
        <TextField label="Date" type="date" value={date} onChange={(event) => event.target.value && setDate(event.target.value)} />
        <div className="apt-nav" role="group" aria-label="Change date">
          <Button variant="secondary" onClick={() => setDate(ShiftDate(date, -step))}>
            Previous
          </Button>
          <Button variant="secondary" onClick={() => setDate(TodayDate())}>
            Today
          </Button>
          <Button variant="secondary" onClick={() => setDate(ShiftDate(date, step))}>
            Next
          </Button>
        </div>
      </div>
      <h2 className="apt-heading" aria-live="polite">
        {heading}
      </h2>
      {error ? <Banner kind="error">{error}</Banner> : null}
      {doctors && doctors.length === 0 ? <Banner kind="info">No doctors are set up yet. Ask an Administrator to add doctors.</Banner> : null}
      {data && data.notShown > 0 ? (
        <Banner kind="warning">
          Showing the first {data.appointments.length} of {data.appointments.length + data.notShown} appointments. Narrow the view to see the rest.
        </Banner>
      ) : null}
      {!data && !error && doctorId ? <Skeleton lines={6} /> : null}
      {data && mode === 'day' ? (
        <DayView
          appointments={data.appointments}
          freeSlots={data.freeSlots}
          doctors={doctors ?? []}
          Has={Has}
          onChanged={() => void load()}
          onBook={(slotStartAt) => setBooking({ slotStartAt })}
        />
      ) : null}
      {data && mode === 'week' ? (
        <WeekView
          weekStart={WeekStart(date)}
          appointments={data.appointments}
          onOpenDay={(day) => {
            setDate(day);
            setMode('day');
          }}
        />
      ) : null}
      {booking && doctors ? (
        <BookingDialog
          doctors={doctors}
          doctorId={doctorId}
          date={date < TodayDate() ? TodayDate() : date}
          slotStartAt={booking.slotStartAt}
          onClose={() => setBooking(null)}
          onDone={() => {
            setBooking(null);
            void load();
          }}
        />
      ) : null}
    </section>
  );
}
