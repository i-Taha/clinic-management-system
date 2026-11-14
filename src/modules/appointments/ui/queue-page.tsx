import { useCallback, useContext, useEffect, useState } from 'react';
import { Badge, Banner, Button, EmptyState, SelectField, Skeleton, ToastContext } from '../../../shared/ui-kit';
import {
  CheckInAppointment,
  LoadAppointments,
  LoadDoctors,
  LoadQueue,
  usePermissions,
  type AppointmentDto,
  type DoctorOption,
} from './apt-api';
import { ErrorText, FormatTime, StatusBadgeKind, StatusText, TodayDate } from './format';
import { WalkInDialog } from './walk-in-dialog';

/** Subtle live refresh: the board reloads every 10 seconds (A33 raised to the 10 s of the task brief). */
export const QUEUE_REFRESH_MS = 10_000;

interface BoardData {
  queue: AppointmentDto[];
  expected: AppointmentDto[];
  loadedAt: Date;
}

/** Daily queue board: waiting, in consultation, expected today, and walk-in registration. */
export function QueuePage() {
  const { Has } = usePermissions();
  const toast = useContext(ToastContext);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [board, setBoard] = useState<BoardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [walkIn, setWalkIn] = useState(false);

  useEffect(() => {
    LoadDoctors()
      .then(setDoctors)
      .catch((caught: unknown) => setError(ErrorText(caught, 'Could not load doctors.')));
  }, []);

  const load = useCallback(async () => {
    try {
      const date = TodayDate();
      const [queue, scheduled] = await Promise.all([
        LoadQueue(date, doctorId),
        LoadAppointments(doctorId ? { date, doctorId, status: 'scheduled' } : { date, status: 'scheduled' }),
      ]);
      setBoard({ queue, expected: scheduled.rows, loadedAt: new Date() });
      setError(null);
    } catch (caught) {
      setError(ErrorText(caught, 'Could not refresh the queue.'));
    }
  }, [doctorId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), QUEUE_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const checkIn = async (appointment: AppointmentDto): Promise<void> => {
    try {
      const updated = await CheckInAppointment(appointment.id);
      toast.Show(`Checked in, queue number ${updated.queueNumber ?? ''}`, 'success');
      void load();
    } catch (caught) {
      toast.Show(ErrorText(caught, 'Check-in failed.'), 'error');
    }
  };

  const waiting = board?.queue.filter((entry) => entry.status === 'checked_in') ?? [];
  const inConsultation = board?.queue.filter((entry) => entry.status === 'in_consultation') ?? [];
  const finished = board?.queue.filter((entry) => entry.status === 'completed') ?? [];

  return (
    <section className="apt-page">
      <div className="apt-page__header">
        <h1>Queue</h1>
        {Has('queue.manage') ? <Button onClick={() => setWalkIn(true)}>Register walk-in</Button> : null}
      </div>
      <div className="apt-toolbar">
        <SelectField
          label="Doctor"
          value={doctorId}
          placeholder="All doctors"
          options={doctors.map((doctor) => ({ value: doctor.id, label: doctor.name }))}
          onChange={(event) => setDoctorId(event.target.value)}
        />
        <p className="apt-muted apt-updated" aria-live="off">
          {board ? `Updated ${FormatTime(board.loadedAt.toISOString())}, refreshes every 10 seconds` : 'Loading...'}
        </p>
      </div>
      {error ? <Banner kind="error">{error}</Banner> : null}
      {!board && !error ? <Skeleton lines={5} /> : null}
      {board ? (
        <div className="apt-board">
          <QueueColumn title="Waiting" entries={waiting} emptyText="Nobody is waiting." />
          <QueueColumn title="In consultation" entries={inConsultation} emptyText="No consultation in progress." />
          <section className="apt-col" aria-label="Expected today">
            <h2>Expected today</h2>
            {board.expected.length === 0 ? <p className="apt-muted">No more scheduled patients today.</p> : null}
            <ul className="apt-queue">
              {board.expected.map((entry) => (
                <li key={entry.id} className="apt-queue__item">
                  <span>
                    <strong>{FormatTime(entry.startAt)}</strong> {entry.patientName ?? 'Patient'}
                    <span className="apt-muted"> {entry.doctorName}</span>
                  </span>
                  {Has('queue.manage') ? (
                    <Button variant="secondary" onClick={() => void checkIn(entry)}>
                      Check in
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
      {board && finished.length > 0 ? (
        <p className="apt-muted">{finished.length} completed today.</p>
      ) : null}
      {board && board.queue.length === 0 && board.expected.length === 0 ? (
        <EmptyState title="The queue is empty" message="Check in a scheduled patient or register a walk-in." />
      ) : null}
      {walkIn ? (
        <WalkInDialog
          doctors={doctors}
          defaultDoctorId={doctorId}
          onClose={() => setWalkIn(false)}
          onDone={() => {
            setWalkIn(false);
            void load();
          }}
        />
      ) : null}
    </section>
  );
}

function QueueColumn({ title, entries, emptyText }: { title: string; entries: AppointmentDto[]; emptyText: string }) {
  return (
    <section className="apt-col" aria-label={title}>
      <h2>{title}</h2>
      {entries.length === 0 ? <p className="apt-muted">{emptyText}</p> : null}
      <ol className="apt-queue">
        {entries.map((entry) => (
          <li key={entry.id} className="apt-queue__item">
            <span className="apt-number" aria-label={`Queue number ${entry.queueNumber}`}>
              {entry.queueNumber}
            </span>
            <span>
              {entry.patientName ?? 'Patient'}
              {entry.type === 'walk_in' ? <span className="apt-muted"> (walk-in)</span> : null}
              <span className="apt-muted"> {entry.doctorName}</span>
            </span>
            <Badge kind={StatusBadgeKind(entry.status)}>{StatusText(entry.status)}</Badge>
          </li>
        ))}
      </ol>
    </section>
  );
}
