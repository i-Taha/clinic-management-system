import { useContext, useState, type FormEvent } from 'react';
import { Banner, Button, DataTable, Modal, SelectField, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import { CreateInvoice, ListInvoices, type Invoice, type InvoiceFilter } from './billing-api';
import { ToFieldMessages, ToMessage } from './form-errors';
import { StatusBadge } from './status-badge';
import { FormatCents, FormatDate } from './money';
import { useLoad } from './use-load';

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'issued', label: 'Issued' },
  { value: 'partially_paid', label: 'Partially paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'void', label: 'Void' },
];

const SUBJECT_OPTIONS = [
  { value: 'visitId', label: 'Completed visit' },
  { value: 'patientId', label: 'Patient (no visit)' },
];

function NewInvoiceDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const toast = useContext(ToastContext);
  const [subject, setSubject] = useState<'visitId' | 'patientId'>('visitId');
  const [identifier, setIdentifier] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!identifier.trim()) {
      setErrors({ [subject]: 'Enter the ID' });
      return;
    }
    setSaving(true);
    try {
      const created = await CreateInvoice({ [subject]: identifier.trim() });
      toast.Show('Draft invoice created', 'success');
      onCreated(created.id);
    } catch (cause) {
      setErrors({ ...ToFieldMessages(cause), form: ToMessage(cause, 'Could not create the invoice') });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="New invoice" onClose={onClose}>
      <form className="bil-form" onSubmit={(event) => void Submit(event)} noValidate>
        {errors.form ? <Banner kind="error">{errors.form}</Banner> : null}
        <SelectField label="Bill for" value={subject} options={SUBJECT_OPTIONS} onChange={(e) => setSubject(e.target.value as 'visitId' | 'patientId')} />
        <TextField
          label={subject === 'visitId' ? 'Visit ID' : 'Patient ID'}
          hint={subject === 'visitId' ? 'Only completed visits can be billed; one invoice per visit' : undefined}
          value={identifier}
          error={errors[subject]}
          onChange={(e) => setIdentifier(e.target.value)}
        />
        <div className="bil-form__actions">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Creating...' : 'Create draft'}</Button>
        </div>
      </form>
    </Modal>
  );
}

interface InvoicesPanelProps {
  canCreate: boolean;
  onOpen: (invoiceId: string) => void;
}

/** Invoice list with status and outstanding filters, and "New invoice". */
export function InvoicesPanel({ canCreate, onOpen }: InvoicesPanelProps) {
  const [filter, setFilter] = useState<InvoiceFilter>({ status: '', outstanding: false });
  const [creating, setCreating] = useState(false);
  const load = useLoad(() => ListInvoices(filter), JSON.stringify(filter));

  const columns = [
    { key: 'number', header: 'Invoice', Cell: (row: Invoice) => <Button variant="ghost" onClick={() => onOpen(row.id)}>{row.invoiceNumber}</Button> },
    { key: 'patient', header: 'Patient', Cell: (row: Invoice) => row.patientName ?? 'Unknown' },
    { key: 'date', header: 'Created', Cell: (row: Invoice) => FormatDate(row.createdAt) },
    { key: 'status', header: 'Status', Cell: (row: Invoice) => <StatusBadge status={row.status} /> },
    { key: 'total', header: 'Total', Cell: (row: Invoice) => FormatCents(row.totalCents) },
    { key: 'balance', header: 'Balance', Cell: (row: Invoice) => FormatCents(row.balanceCents) },
  ];

  return (
    <section aria-label="Invoices">
      <div className="bil-toolbar">
        <SelectField label="Status" placeholder="All" value={filter.status} options={STATUS_OPTIONS} onChange={(e) => setFilter({ ...filter, status: e.target.value as InvoiceFilter['status'] })} />
        <label className="bil-check">
          <input type="checkbox" checked={filter.outstanding} onChange={(e) => setFilter({ ...filter, outstanding: e.target.checked })} />
          Outstanding only
        </label>
        {canCreate ? <Button onClick={() => setCreating(true)}>New invoice</Button> : null}
      </div>
      {load.error ? <Banner kind="error">{load.error} <Button variant="secondary" onClick={load.Reload}>Retry</Button></Banner> : null}
      {load.loading && !load.data ? (
        <Skeleton lines={4} />
      ) : (
        <DataTable caption="Invoices" columns={columns} rows={load.data ?? []} RowKey={(row) => row.id} emptyTitle="No invoices found" emptyMessage="Change the filters, or create an invoice for a completed visit." />
      )}
      {creating ? <NewInvoiceDialog onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); onOpen(id); }} /> : null}
    </section>
  );
}
