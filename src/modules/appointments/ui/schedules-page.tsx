import { useEffect, useState } from 'react';
import { Banner, SelectField } from '../../../shared/ui-kit';
import { LoadDoctors, type DoctorOption } from './apt-api';
import { ErrorText } from './format';
import { ScheduleEditor } from './schedule-editor';
import { TimeOffPanel } from './time-off-panel';

/** Doctor schedule editor page (Admin): weekly availability and time off. */
export function SchedulesPage() {
  const [doctors, setDoctors] = useState<DoctorOption[] | null>(null);
  const [doctorId, setDoctorId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    LoadDoctors()
      .then((loaded) => {
        setDoctors(loaded);
        setDoctorId(loaded[0]?.id ?? '');
      })
      .catch((caught: unknown) => setError(ErrorText(caught, 'Could not load doctors.')));
  }, []);

  return (
    <section className="apt-page">
      <div className="apt-page__header">
        <h1>Doctor schedules</h1>
      </div>
      {error ? <Banner kind="error">{error}</Banner> : null}
      {doctors && doctors.length === 0 ? <Banner kind="info">No doctors exist yet. Create a user with the Doctor role first.</Banner> : null}
      <SelectField
        label="Doctor"
        value={doctorId}
        options={(doctors ?? []).map((doctor) => ({ value: doctor.id, label: doctor.name }))}
        onChange={(event) => setDoctorId(event.target.value)}
      />
      {doctorId ? (
        <>
          <ScheduleEditor doctorId={doctorId} />
          <TimeOffPanel doctorId={doctorId} />
        </>
      ) : null}
    </section>
  );
}
