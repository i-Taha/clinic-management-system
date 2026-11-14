import { useContext, useState } from 'react';
import { Badge, Banner, Button, DataTable, Modal, SelectField, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import { DecideRefund, ListRefunds, type Refund } from './billing-api';
import { ToMessage } from './form-errors';
import { FormatCents, FormatDate } from './money';
import { useLoad } from './use-load';

const STATUS_FILTER = [
  { value: 'requested', label: 'Waiting for a decision' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

function DecisionDialog({ refund, decision, onClose, onDone }: { refund: Refund; decision: 'approve' | 'reject'; onClose: () => void; onDone: () => void }) {
  const toast = useContext(ToastContext);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function Confirm(): Promise<void> {
    setSaving(true);
    try {
      await DecideRefund(refund.id, decision, note.trim());
      toast.Show(decision === 'approve' ? 'Refund approved' : 'Refund rejected', 'success');
      onDone();
    } catch (cause) {
      setError(ToMessage(cause, 'Could not save the decision'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={`${decision === 'approve' ? 'Approve' : 'Reject'} refund of ${FormatCents(refund.amountCents)}?`}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant={decision === 'approve' ? 'primary' : 'danger'} disabled={saving} onClick={() => void Confirm()}>
            {decision === 'approve' ? 'Approve' : 'Reject'}
          </Button>
        </>
      }
    >
      <p>Invoice {refund.invoiceNumber}. Reason given: {refund.reason}</p>
      {error ? <Banner kind="error">{error}</Banner> : null}
      <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

/** US-BIL-006: Admin decides refund requests. The server refuses a decision by the person who requested it. */
export function RefundsPanel() {
  const [status, setStatus] = useState('requested');
  const [deciding, setDeciding] = useState<{ refund: Refund; decision: 'approve' | 'reject' } | null>(null);
  const load = useLoad(() => ListRefunds(status), `refunds-${status}`);

  const columns = [
    { key: 'invoice', header: 'Invoice', Cell: (row: Refund) => row.invoiceNumber ?? '' },
    { key: 'amount', header: 'Amount', Cell: (row: Refund) => FormatCents(row.amountCents) },
    { key: 'reason', header: 'Reason', Cell: (row: Refund) => row.reason },
    { key: 'date', header: 'Requested', Cell: (row: Refund) => FormatDate(row.requestedAt) },
    { key: 'status', header: 'Status', Cell: (row: Refund) => <Badge kind={row.status === 'approved' ? 'success' : row.status === 'rejected' ? 'danger' : 'warning'}>{row.status}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      Cell: (row: Refund) =>
        row.status === 'requested' ? (
          <span className="bil-row-actions">
            <Button onClick={() => setDeciding({ refund: row, decision: 'approve' })}>Approve</Button>
            <Button variant="danger" onClick={() => setDeciding({ refund: row, decision: 'reject' })}>Reject</Button>
          </span>
        ) : null,
    },
  ];

  return (
    <section aria-label="Refund requests">
      <div className="bil-toolbar">
        <SelectField label="Show" value={status} options={STATUS_FILTER} onChange={(e) => setStatus(e.target.value)} />
      </div>
      {load.error ? <Banner kind="error">{load.error}</Banner> : null}
      {load.loading && !load.data ? (
        <Skeleton lines={3} />
      ) : (
        <DataTable caption="Refund requests" columns={columns} rows={load.data ?? []} RowKey={(row) => row.id} emptyTitle="No refund requests" />
      )}
      {deciding ? (
        <DecisionDialog
          refund={deciding.refund}
          decision={deciding.decision}
          onClose={() => setDeciding(null)}
          onDone={() => {
            setDeciding(null);
            load.Reload();
          }}
        />
      ) : null}
    </section>
  );
}
