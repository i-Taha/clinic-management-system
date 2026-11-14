import { useContext, useState } from 'react';
import { Banner, Button, DataTable, Modal, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import { GetInvoice, IssueInvoice, UpdateInvoice, VoidInvoice, type InvoiceDetail } from './billing-api';
import { ToMessage } from './form-errors';
import { InvoiceActions, type InvoiceDialog } from './invoice-actions';
import { BuildLineColumns, BuildPaymentColumns } from './invoice-columns';
import { InvoiceLinesEditor, LinesWithout } from './invoice-lines-editor';
import { FormatCents } from './money';
import { PaymentDialog } from './payment-dialog';
import { RefundDialog } from './refund-dialog';
import { StatusBadge } from './status-badge';
import { useLoad } from './use-load';

function VoidDialog({ invoice, onClose, onVoided }: { invoice: InvoiceDetail; onClose: () => void; onVoided: (next: InvoiceDetail) => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function Confirm(): Promise<void> {
    if (!reason.trim()) {
      setError('A reason is required');
      return;
    }
    try {
      onVoided(await VoidInvoice(invoice.id, reason.trim()));
    } catch (cause) {
      setError(ToMessage(cause, 'Could not void the invoice'));
    }
  }

  return (
    <Modal
      title={`Void ${invoice.invoiceNumber}?`}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={() => void Confirm()}>Void invoice</Button>
        </>
      }
    >
      <p>A void invoice cannot be changed or paid. This cannot be undone.</p>
      <TextField label="Reason" value={reason} error={error ?? undefined} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

function Totals({ invoice }: { invoice: InvoiceDetail }) {
  return (
    <dl className="bil-totals">
      <dt>Subtotal</dt><dd>{FormatCents(invoice.subtotalCents)}</dd>
      <dt>Discount</dt><dd>-{FormatCents(invoice.discountCents)}</dd>
      <dt>Tax ({invoice.taxRateBp / 100}%)</dt><dd>{FormatCents(invoice.taxCents)}</dd>
      <dt>Total</dt><dd>{FormatCents(invoice.totalCents)}</dd>
      <dt>Paid</dt><dd>{FormatCents(invoice.paidCents)}</dd>
      <dt>Balance due</dt><dd>{FormatCents(invoice.balanceCents)}</dd>
    </dl>
  );
}

interface EditorProps {
  invoiceId: string;
  permissions: string[];
  onBack: () => void;
  onPrint: (invoiceId: string) => void;
}

/** US-BIL-002..006 workspace for one invoice: lines, discount, issue, payments, refunds, void. */
export function InvoiceEditor({ invoiceId, permissions, onBack, onPrint }: EditorProps) {
  const toast = useContext(ToastContext);
  const load = useLoad(() => GetInvoice(invoiceId), invoiceId);
  const [current, setCurrent] = useState<InvoiceDetail | null>(null);
  const [dialog, setDialog] = useState<InvoiceDialog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const invoice = current ?? load.data;

  if (load.error) return <Banner kind="error">{load.error}</Banner>;
  if (!invoice) return <Skeleton lines={6} />;

  const canEditDraft = invoice.status === 'draft' && permissions.includes('invoices.create');

  async function Run(work: () => Promise<InvoiceDetail>, message: string): Promise<void> {
    try {
      setCurrent(await work());
      setError(null);
      toast.Show(message, 'success');
    } catch (cause) {
      setError(ToMessage(cause, 'The change could not be saved'));
    }
  }

  const lineColumns = BuildLineColumns(canEditDraft, (line) =>
    void Run(() => UpdateInvoice(invoice.id, { lines: LinesWithout(invoice, invoice.lines.indexOf(line)) }), 'Service removed'),
  );
  const close = (): void => setDialog(null);

  return (
    <section aria-label={`Invoice ${invoice.invoiceNumber}`} className="bil-editor">
      <div className="bil-toolbar">
        <Button variant="secondary" onClick={onBack}>Back to invoices</Button>
        <h2 className="bil-heading">{invoice.invoiceNumber} <StatusBadge status={invoice.status} /></h2>
        {permissions.includes('billing.print') ? <Button variant="secondary" onClick={() => onPrint(invoice.id)}>Print</Button> : null}
      </div>
      <p>Patient: {invoice.patientName ?? 'Unknown'}</p>
      {error ? <Banner kind="error">{error}</Banner> : null}
      {invoice.status === 'void' ? <Banner kind="warning">Void: {invoice.voidReason}</Banner> : null}
      <DataTable caption="Invoice lines" columns={lineColumns} rows={invoice.lines} RowKey={(row) => row.id} emptyTitle="No services yet" emptyMessage={canEditDraft ? 'Add a service below.' : undefined} />
      {canEditDraft ? <InvoiceLinesEditor invoice={invoice} onChanged={setCurrent} /> : null}
      <Totals invoice={invoice} />
      <InvoiceActions invoice={invoice} permissions={permissions} onOpen={setDialog} onIssue={() => void Run(() => IssueInvoice(invoice.id), 'Invoice issued')} />
      <h3>Payments</h3>
      <DataTable caption="Payments" columns={BuildPaymentColumns()} rows={invoice.payments} RowKey={(row) => row.id} emptyTitle="No payments yet" />
      {dialog === 'pay' ? <PaymentDialog invoice={invoice} onClose={close} onSaved={(next) => { setCurrent(next); close(); }} /> : null}
      {dialog === 'refund' ? <RefundDialog invoice={invoice} onClose={close} onSaved={close} /> : null}
      {dialog === 'void' ? <VoidDialog invoice={invoice} onClose={close} onVoided={(next) => { setCurrent(next); close(); }} /> : null}
    </section>
  );
}
