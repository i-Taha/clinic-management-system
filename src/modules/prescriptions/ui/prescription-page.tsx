import { useContext, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Banner, Button, EmptyState, Modal, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import { PrescriptionEditor } from './prescription-editor';
import { CancelPrescription, GetPrescription, ToMessage, usePermissions, type PrescriptionDto } from './rx-api';
import { StatusBadge } from './status-badge';
import { useLoad } from './use-load';

type HasPermission = (permission: string) => boolean;
const HEADINGS = ['Drug', 'Dose', 'Frequency', 'Days', 'Quantity', 'Dispensed', 'Instructions'];

function CancelControl({ rx, onDone }: { rx: PrescriptionDto; onDone: () => void }) {
  const toast = useContext(ToastContext);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | undefined>();

  async function Confirm(): Promise<void> {
    if (reason.trim() === '') return setError('A reason is required');
    try {
      await CancelPrescription(rx.id, reason.trim());
      toast.Show('Prescription cancelled', 'success');
      setOpen(false);
      onDone();
    } catch (cause) {
      setError(ToMessage(cause, 'Could not cancel'));
    }
  }

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Cancel prescription</Button>
      {open ? (
        <Modal
          title="Cancel this prescription?"
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setOpen(false)}>Keep it</Button>
              <Button variant="danger" onClick={() => void Confirm()}>Cancel prescription</Button>
            </>
          }
        >
          <p>It stays in the record as cancelled and can no longer be dispensed.</p>
          <TextField label="Reason for cancelling" value={reason} error={error} maxLength={200} onChange={(event) => setReason(event.target.value)} />
        </Modal>
      ) : null}
    </>
  );
}

function LinesTable({ lines }: { lines: PrescriptionDto['lines'] }) {
  return (
    <div className="cms-table-wrap">
      <table className="cms-table">
        <caption className="rx-sr-only">Prescription lines</caption>
        <thead>
          <tr>
            {HEADINGS.map((heading) => (
              <th scope="col" key={heading}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id}>
              <td>{line.drugName}</td>
              <td>{line.dose}</td>
              <td>{line.frequency}</td>
              <td>{line.durationDays}</td>
              <td>{line.quantity}</td>
              <td>{line.dispensedQuantity}</td>
              <td>{line.instructions ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReadOnlyActions({ rx, Has, onChanged }: { rx: PrescriptionDto; Has: HasPermission; onChanged: () => void }) {
  const printable = rx.status !== 'draft' && rx.status !== 'cancelled';
  const cancellable = rx.status === 'issued' || rx.status === 'draft';
  return (
    <div className="rx-actions">
      {Has('rx.print') && printable ? <Link className="cms-btn cms-btn--secondary" to={`/prescriptions/${rx.id}/print`}>Print view</Link> : null}
      {Has('rx.write') && cancellable ? <CancelControl rx={rx} onDone={onChanged} /> : null}
    </div>
  );
}

function ReadOnlyView({ rx, Has, onChanged }: { rx: PrescriptionDto; Has: HasPermission; onChanged: () => void }) {
  return (
    <div className="rx-page">
      <p>
        <StatusBadge status={rx.status} /> {rx.issuedAt ? `Issued ${rx.issuedAt.slice(0, 10)}` : null}
      </p>
      {rx.cancelReason ? <Banner kind="info">Cancelled: {rx.cancelReason}</Banner> : null}
      {rx.allergyOverrideReason ? <Banner kind="warning" title="Advisory warning overridden">{rx.allergyOverrideReason}</Banner> : null}
      <LinesTable lines={rx.lines} />
      {rx.notes ? <p>Notes: {rx.notes}</p> : null}
      <ReadOnlyActions rx={rx} Has={Has} onChanged={onChanged} />
    </div>
  );
}

function NewPrescription({ visitId }: { visitId: string | null }) {
  const { Has, ready } = usePermissions();
  if (!visitId) return <EmptyState title="Choose a visit" message="Open a visit and use its Prescriptions tab to start a prescription." />;
  return (
    <div className="rx-page">
      <h1>New prescription</h1>
      {ready && !Has('rx.write') ? <Banner kind="error">You do not have permission to prescribe.</Banner> : <PrescriptionEditor visitId={visitId} />}
    </div>
  );
}

/** One prescription (`/prescriptions/:id`) or a new one for a visit (`/prescriptions/new?visitId=`). */
export function PrescriptionPage() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const { Has } = usePermissions();
  const load = useLoad(async () => (id ? GetPrescription(id) : null), id ?? 'new');

  if (!id) return <NewPrescription visitId={search.get('visitId')} />;
  if (load.loading) return <Skeleton />;
  if (load.error || !load.data) return <Banner kind="error">{load.error ?? 'Prescription not found'}</Banner>;
  const rx = load.data;
  const editable = rx.status === 'draft' && Has('rx.write');
  return (
    <div className="rx-page">
      <h1>Prescription</h1>
      {editable ? <PrescriptionEditor key={rx.id} visitId={rx.visitId} draft={rx} /> : <ReadOnlyView rx={rx} Has={Has} onChanged={load.Reload} />}
    </div>
  );
}
