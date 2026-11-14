import { useContext, useState } from 'react';
import { Badge, Banner, Button, DataTable, Skeleton, ToastContext, type BadgeKind, type DataColumn } from '../../../shared/ui-kit';
import { LabOrderForm } from './lab-order-form';
import { LabResultDialog } from './lab-result-dialog';
import { CancelLabOrder, ListLabOrders, ToMessage, usePermissions, type LabOrder } from './rx-api';
import { useLoad } from './use-load';

const STATUS: Record<LabOrder['status'], BadgeKind> = { ordered: 'info', resulted: 'success', cancelled: 'danger' };

function ResultText({ order }: { order: LabOrder }) {
  const result = order.result;
  if (!result) return <span className="rx-muted">No result yet</span>;
  return (
    <span>
      {result.value} {result.unit ?? ''} <Badge kind={result.abnormalFlag === 'normal' ? 'success' : 'warning'}>{result.abnormalFlag}</Badge>
      {result.history.length > 0 ? <span className="rx-muted"> ({result.history.length} earlier value(s) kept)</span> : null}
    </span>
  );
}

interface ColumnHandlers {
  Has: (permission: string) => boolean;
  onEnter: (order: LabOrder) => void;
  onCancel: (order: LabOrder) => void;
}

function BuildColumns({ Has, onEnter, onCancel }: ColumnHandlers): DataColumn<LabOrder>[] {
  return [
    { key: 'test', header: 'Test', Cell: (row) => `${row.testName}${row.priority === 'urgent' ? ' (urgent)' : ''}` },
    { key: 'status', header: 'Status', Cell: (row) => <Badge kind={STATUS[row.status]}>{row.status}</Badge> },
    { key: 'result', header: 'Result', Cell: (row) => <ResultText order={row} /> },
    {
      key: 'actions',
      header: 'Actions',
      Cell: (row) => (
        <span className="rx-actions">
          {Has('lab.result') && row.status !== 'cancelled' ? (
            <Button variant="secondary" onClick={() => onEnter(row)}>{row.result ? 'Correct result' : 'Enter result'}</Button>
          ) : null}
          {Has('lab.order') && row.status === 'ordered' ? <Button variant="ghost" onClick={() => onCancel(row)}>Cancel order</Button> : null}
        </span>
      ),
    },
  ];
}

/** Lab orders of a visit (or all, for the lab page): order form for doctors, result entry for nurses. */
export function LabsPanel({ visitId }: { visitId?: string | undefined }) {
  const toast = useContext(ToastContext);
  const { Has } = usePermissions();
  const load = useLoad(() => ListLabOrders(visitId), visitId ?? 'all');
  const [entering, setEntering] = useState<LabOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function Cancel(order: LabOrder): Promise<void> {
    try {
      await CancelLabOrder(order.id);
      toast.Show('Lab order cancelled', 'success');
      load.Reload();
    } catch (cause) {
      setError(ToMessage(cause, 'Could not cancel the order'));
    }
  }

  const columns = BuildColumns({ Has, onEnter: setEntering, onCancel: (order) => void Cancel(order) });
  const message = error ?? load.error;
  return (
    <div className="rx-page">
      {message ? <Banner kind="error">{message}</Banner> : null}
      {visitId && Has('lab.order') ? <LabOrderForm visitId={visitId} onDone={load.Reload} /> : null}
      {load.loading ? (
        <Skeleton />
      ) : (
        <DataTable caption="Lab orders" columns={columns} rows={load.data ?? []} RowKey={(row) => row.id} emptyTitle="No lab orders" emptyMessage="Nothing has been ordered yet." />
      )}
      {entering ? (
        <LabResultDialog
          order={entering}
          onClose={() => setEntering(null)}
          onDone={() => {
            setEntering(null);
            load.Reload();
          }}
        />
      ) : null}
    </div>
  );
}
