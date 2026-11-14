import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Banner, DataTable, Skeleton, type DataColumn } from '../../../shared/ui-kit';
import { FormatDateTime } from './form-errors';
import { StartVisitForm } from './start-visit-form';
import { useLoad } from './use-load';
import { GetMe, ListOpenVisits, ListPatientVisits, type VisitListItem } from './vis-api';

const COLUMNS: DataColumn<VisitListItem>[] = [
  { key: 'started', header: 'Started', Cell: (row) => <Link to={`/visits/${row.id}`}>{FormatDateTime(row.startedAt)}</Link> },
  { key: 'patient', header: 'Patient', Cell: (row) => row.patientName ?? row.patientId },
  { key: 'doctor', header: 'Doctor', Cell: (row) => row.doctorName ?? '-' },
  { key: 'diagnosis', header: 'Primary diagnosis', Cell: (row) => row.primaryDiagnosisCode ?? '-' },
  { key: 'status', header: 'Status', Cell: (row) => <Badge kind={row.status === 'open' ? 'info' : 'success'}>{row.status === 'open' ? 'Open' : 'Completed'}</Badge> },
];

/**
 * `/visits`: open visits and a start form. `?patientId=` shows that patient's visit history (US-VIS-006, linked from the
 * patient record); `?appointmentId=` pre-fills the start form (linked from the queue).
 */
export function VisitsPage() {
  const [params] = useSearchParams();
  const patientId = params.get('patientId') ?? '';
  const appointmentId = params.get('appointmentId') ?? '';
  const me = useLoad(GetMe, 'me');
  const list = useLoad(() => (patientId ? ListPatientVisits(patientId) : ListOpenVisits()), patientId);

  if (!me.data) return me.error ? <Banner kind="error">{me.error}</Banner> : <Skeleton lines={4} />;
  const canStart = me.data.permissions.includes('visits.start');
  return (
    <div className="vis-page">
      <h1>{patientId ? 'Patient visit history' : 'Visits'}</h1>
      {canStart ? <StartVisitForm initialAppointmentId={appointmentId} initialPatientId={patientId} /> : null}
      <h2>{patientId ? 'Visits, newest first' : 'Open visits'}</h2>
      {list.error ? <Banner kind="error">{list.error}</Banner> : null}
      {list.loading && !list.data ? <Skeleton lines={3} /> : null}
      {list.data ? (
        <DataTable
          columns={COLUMNS}
          rows={list.data}
          RowKey={(row) => row.id}
          caption={patientId ? 'Visit history' : 'Open visits'}
          emptyTitle={patientId ? 'No visits recorded for this patient' : 'No open visits'}
        />
      ) : null}
    </div>
  );
}
