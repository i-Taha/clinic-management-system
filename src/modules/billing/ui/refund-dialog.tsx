import { useContext, useState, type FormEvent } from 'react';
import { Banner, Button, Modal, SelectField, TextField, ToastContext } from '../../../shared/ui-kit';
import { RequestRefund, type InvoiceDetail } from './billing-api';
import { ToFieldMessages, ToMessage } from './form-errors';
import { CentsToInput, FormatCents, ParseDollarsToCents } from './money';

/** US-BIL-006: asks for a refund; an Admin other than the requester decides on the Refund requests tab. */
export function RefundDialog({ invoice, onClose, onSaved }: { invoice: InvoiceDetail; onClose: () => void; onSaved: () => void }) {
  const toast = useContext(ToastContext);
  const payments = invoice.payments;
  const [paymentId, setPaymentId] = useState(payments[0]?.id ?? '');
  const selected = payments.find((payment) => payment.id === paymentId);
  const [amount, setAmount] = useState(selected ? CentsToInput(selected.amountCents - selected.refundedCents) : '');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const cents = ParseDollarsToCents(amount);
    const found: Record<string, string> = {};
    if (Number.isNaN(cents) || cents < 1) found.amountCents = 'Enter an amount greater than 0';
    if (reason.trim().length < 3) found.reason = 'A reason is required (at least 3 characters)';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await RequestRefund(paymentId, { amountCents: cents, reason: reason.trim() });
      toast.Show('Refund requested; an Admin must approve it', 'success');
      onSaved();
    } catch (cause) {
      setErrors({ ...ToFieldMessages(cause), form: ToMessage(cause, 'Could not request the refund') });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Request refund for ${invoice.invoiceNumber}`} onClose={onClose}>
      <form className="bil-form" onSubmit={(event) => void Submit(event)} noValidate>
        {errors.form ? <Banner kind="error">{errors.form}</Banner> : null}
        <SelectField
          label="Payment"
          value={paymentId}
          options={payments.map((payment) => ({ value: payment.id, label: `${payment.receiptNumber} - ${FormatCents(payment.amountCents)}` }))}
          onChange={(e) => setPaymentId(e.target.value)}
        />
        <TextField label="Refund amount (USD)" inputMode="decimal" value={amount} error={errors.amountCents} onChange={(e) => setAmount(e.target.value)} />
        <TextField label="Reason" value={reason} error={errors.reason} onChange={(e) => setReason(e.target.value)} />
        <div className="bil-form__actions">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving || !paymentId}>{saving ? 'Sending...' : 'Request refund'}</Button>
        </div>
      </form>
    </Modal>
  );
}
