import { useContext, useState, type FormEvent } from 'react';
import { Banner, Button, Modal, SelectField, SimulatedBadge, TextField, ToastContext } from '../../../shared/ui-kit';
import { RecordPayment, type InvoiceDetail, type PaymentInput } from './billing-api';
import { ToFieldMessages, ToMessage } from './form-errors';
import { CentsToInput, FormatCents, ParseDollarsToCents } from './money';

const METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card_simulated', label: 'Card (SIMULATED)' },
];

const OUTCOMES = [
  { value: 'SIM-APPROVE', label: 'Approve the payment' },
  { value: 'SIM-DECLINE', label: 'Decline the payment' },
];

interface PaymentDialogProps {
  invoice: InvoiceDetail;
  onClose: () => void;
  onSaved: (updated: InvoiceDetail) => void;
}

/** US-BIL-004/005: cash or SIMULATED card payment. No card numbers are asked for or stored (G-34). */
export function PaymentDialog({ invoice, onClose, onSaved }: PaymentDialogProps) {
  const toast = useContext(ToastContext);
  const [method, setMethod] = useState<'cash' | 'card_simulated'>('cash');
  const [amount, setAmount] = useState(CentsToInput(invoice.balanceCents));
  const [reference, setReference] = useState('');
  const [outcome, setOutcome] = useState('SIM-APPROVE');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const isCard = method === 'card_simulated';

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const cents = ParseDollarsToCents(amount);
    if (Number.isNaN(cents) || cents < 1) {
      setErrors({ amountCents: 'Enter an amount greater than 0, such as 25 or 25.50' });
      return;
    }
    const input: PaymentInput = { method, amountCents: cents };
    if (isCard) input.cardToken = outcome;
    else if (reference.trim()) input.reference = reference.trim();
    setSaving(true);
    setErrors({});
    try {
      const result = await RecordPayment(invoice.id, input);
      toast.Show(isCard ? 'Simulated card payment approved' : 'Payment recorded', 'success');
      onSaved(result.invoice);
    } catch (cause) {
      setErrors({ ...ToFieldMessages(cause), form: ToMessage(cause, 'Could not record the payment') });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Record payment for ${invoice.invoiceNumber}`} onClose={onClose}>
      <form className="bil-form" onSubmit={(event) => void Submit(event)} noValidate>
        <p>Balance due: <strong>{FormatCents(invoice.balanceCents)}</strong></p>
        {errors.form ? <Banner kind="error">{errors.form}</Banner> : null}
        <SelectField label="Method" value={method} options={METHODS} onChange={(e) => setMethod(e.target.value as 'cash' | 'card_simulated')} />
        {isCard ? (
          <div className="bil-simulated" role="note">
            <SimulatedBadge />
            <span>No real card is charged. Do not type card numbers. Pick the result you want to test.</span>
          </div>
        ) : null}
        <TextField label="Amount (USD)" inputMode="decimal" value={amount} error={errors.amountCents} onChange={(e) => setAmount(e.target.value)} />
        {isCard ? (
          <SelectField label="Simulated terminal result" value={outcome} options={OUTCOMES} error={errors.cardToken} onChange={(e) => setOutcome(e.target.value)} />
        ) : (
          <TextField label="Reference (optional)" hint="Receipt book number or note. Never a card number." value={reference} error={errors.reference} onChange={(e) => setReference(e.target.value)} />
        )}
        <div className="bil-form__actions">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Recording...' : 'Record payment'}</Button>
        </div>
      </form>
    </Modal>
  );
}
