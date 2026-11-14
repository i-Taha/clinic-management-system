import { useContext, useRef, useState, type FormEvent } from 'react';
import { Banner, Button, DataTable, EmptyState, Modal, Skeleton, TextField, ToastContext, type DataColumn } from '../../../shared/ui-kit';
import { Dispense, GetWorklist, type WorklistLine } from './inventory-api';
import { useLoad } from './use-load';

interface DispenseDialogProps {
  line: WorklistLine;
  onClose: () => void;
  onDone: () => void;
}

function DispenseDialog({ line, onClose, onDone }: DispenseDialogProps) {
  const toast = useContext(ToastContext);
  const [quantity, setQuantity] = useState(String(line.remainingQuantity));
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  // One key per opened dialog: a double click or a retry after a network error cannot dispense twice.
  const keyRef = useRef(`ui-${crypto.randomUUID()}`);

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const amount = Number(quantity);
    setError(null);
    if (!Number.isInteger(amount) || amount < 1 || amount > line.remainingQuantity) {
      setFieldError(`Enter a whole number from 1 to ${line.remainingQuantity}`);
      return;
    }
    setFieldError(undefined);
    setSaving(true);
    try {
      await Dispense({ prescriptionLineId: line.lineId, quantity: amount, idempotencyKey: keyRef.current });
      toast.Show(`Dispensed ${amount} x ${line.drugName}`, 'success');
      onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not dispense');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Dispense ${line.drugName}`} onClose={onClose}>
      <form onSubmit={(event) => void Submit(event)} className="inv-form" noValidate>
        {error ? <Banner kind="error">{error}</Banner> : null}
        <p>
          Prescribed {line.quantity}, already dispensed {line.dispensedQuantity}, remaining {line.remainingQuantity}. Stock is taken from the
          batch that expires first; expired batches are never used.
        </p>
        <TextField label="Quantity to dispense" inputMode="numeric" value={quantity} error={fieldError} onChange={(e) => setQuantity(e.target.value)} />
        <div className="inv-form__actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Dispensing...' : 'Dispense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Issued prescription lines waiting to be dispensed (US-INV-004). Empty state when RX is not available. */
export function WorklistPanel() {
  const load = useLoad(GetWorklist, 'worklist');
  const [selected, setSelected] = useState<WorklistLine | null>(null);

  const columns: DataColumn<WorklistLine>[] = [
    { key: 'drug', header: 'Prescribed drug', Cell: (row) => row.drugName },
    { key: 'item', header: 'Catalogue item', Cell: (row) => row.itemName ?? 'Not linked' },
    { key: 'remaining', header: 'Remaining to dispense', Cell: (row) => row.remainingQuantity },
    { key: 'available', header: 'In stock', Cell: (row) => row.availableQuantity ?? '-' },
    {
      key: 'action',
      header: 'Action',
      Cell: (row) => (
        <Button variant="ghost" disabled={row.itemId === null} onClick={() => setSelected(row)} aria-label={`Dispense ${row.drugName}`}>
          Dispense
        </Button>
      ),
    },
  ];

  return (
    <section aria-label="Dispense worklist">
      <div className="inv-toolbar">
        <h2 className="inv-heading">Dispense worklist</h2>
        <Button variant="secondary" onClick={load.Reload}>
          Refresh
        </Button>
      </div>
      {load.error ? <Banner kind="error">{load.error}</Banner> : null}
      {load.loading && !load.data ? <Skeleton lines={3} /> : null}
      {load.data && !load.data.available ? (
        <EmptyState
          title="Prescriptions are not available"
          message="The prescriptions module is not connected right now, so there is nothing to dispense. Items and stock can still be managed."
        />
      ) : null}
      {load.data?.available ? (
        <DataTable
          caption="Issued prescription lines"
          columns={columns}
          rows={load.data.lines}
          RowKey={(row) => row.lineId}
          emptyTitle="Nothing to dispense"
          emptyMessage="Issued prescriptions appear here."
        />
      ) : null}
      {selected ? (
        <DispenseDialog
          line={selected}
          onClose={() => setSelected(null)}
          onDone={() => {
            setSelected(null);
            load.Reload();
          }}
        />
      ) : null}
    </section>
  );
}
