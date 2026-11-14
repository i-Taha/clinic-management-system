import { Link } from 'react-router-dom';
import { Banner, DataTable, Skeleton, type DataColumn } from '../../../shared/ui-kit';
import { StatusBadge } from './status-badge';
import { ListPrescriptions, type PrescriptionSummary } from './rx-api';
import { useLoad } from './use-load';

/** Table of prescriptions for one visit, or filtered by status (comma-separated) when no visit is given. */
export function PrescriptionsPanel({ visitId, status = '' }: { visitId?: string | undefined; status?: string }) {
  const load = useLoad(() => ListPrescriptions(visitId, status), `${visitId ?? ''}|${status}`);
  const columns: DataColumn<PrescriptionSummary>[] = [
    { key: 'date', header: 'Created', Cell: (row) => row.createdAt.slice(0, 10) },
    { key: 'status', header: 'Status', Cell: (row) => <StatusBadge status={row.status} /> },
    { key: 'lines', header: 'Lines', Cell: (row) => row.lineCount },
    { key: 'open', header: 'Open', Cell: (row) => <Link to={`/prescriptions/${row.id}`}>View prescription</Link> },
  ];
  if (load.loading) return <Skeleton />;
  if (load.error) return <Banner kind="error">{load.error}</Banner>;
  return (
    <DataTable
      caption="Prescriptions"
      columns={columns}
      rows={load.data ?? []}
      RowKey={(row) => row.id}
      emptyTitle="No prescriptions"
      emptyMessage={visitId ? 'No prescriptions on this visit yet.' : 'Nothing matches this filter.'}
    />
  );
}
