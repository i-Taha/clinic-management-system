import { useContext, useState, type FormEvent } from 'react';
import { Banner, Button, Modal, TextField, ToastContext } from '../../../shared/ui-kit';
import { ToFieldMessages, ToMessage, ToWholeNumber } from './form-errors';
import { AdjustStock, ReceiveStock, type Batch } from './inventory-api';

export type StockDialogMode = { kind: 'in'; itemId: string } | { kind: 'adjust'; batch: Batch };

interface StockDialogProps {
  mode: StockDialogMode;
  onClose: () => void;
  onSaved: () => void;
}

interface StockValues {
  batchNumber: string;
  expiryDate: string;
  quantity: string;
  reason: string;
}

function ValidateStock(values: StockValues, isAdjust: boolean): Record<string, string> {
  const found: Record<string, string> = {};
  const amount = ToWholeNumber(values.quantity);
  if (isAdjust) {
    if (!Number.isInteger(amount) || amount === 0) found.quantity = 'Enter a whole number other than 0 (negative removes stock)';
    if (!values.reason.trim()) found.reason = 'A reason is required';
    return found;
  }
  if (!values.batchNumber.trim()) found.batchNumber = 'Batch number is required';
  if (!values.expiryDate) found.expiryDate = 'Expiry date is required';
  if (!Number.isInteger(amount) || amount < 1) found.quantity = 'Enter a whole number of 1 or more';
  return found;
}

/** Stock-in (new or existing batch) and adjustment-with-reason dialog (US-INV-002, US-INV-003). */
export function StockDialog({ mode, onClose, onSaved }: StockDialogProps) {
  const toast = useContext(ToastContext);
  const isAdjust = mode.kind === 'adjust';
  const [values, setValues] = useState<StockValues>({ batchNumber: '', expiryDate: '', quantity: '', reason: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const Bind = (field: keyof StockValues) => (e: { target: { value: string } }) =>
    setValues({ ...values, [field]: e.target.value });

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const found = ValidateStock(values, isAdjust);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const amount = Number(values.quantity);
      if (mode.kind === 'adjust') {
        await AdjustStock({ batchId: mode.batch.id, quantityDelta: amount, reason: values.reason.trim() });
        toast.Show('Adjustment recorded', 'success');
      } else {
        await ReceiveStock(mode.itemId, {
          batchNumber: values.batchNumber.trim(),
          expiryDate: values.expiryDate,
          quantity: amount,
        });
        toast.Show('Stock received', 'success');
      }
      onSaved();
    } catch (cause) {
      setErrors(ToFieldMessages(cause, { quantityDelta: 'quantity' }));
      setFormError(ToMessage(cause, 'Could not save'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={mode.kind === 'adjust' ? `Adjust batch ${mode.batch.batchNumber}` : 'Receive stock'} onClose={onClose}>
      <form onSubmit={(event) => void Submit(event)} className="inv-form" noValidate>
        {formError ? <Banner kind="error">{formError}</Banner> : null}
        {mode.kind === 'adjust' ? (
          <p>Current quantity: {mode.batch.quantityOnHand}</p>
        ) : (
          <>
            <TextField label="Batch number" value={values.batchNumber} error={errors.batchNumber} onChange={Bind('batchNumber')} />
            <TextField label="Expiry date" type="date" value={values.expiryDate} error={errors.expiryDate} onChange={Bind('expiryDate')} />
          </>
        )}
        <TextField
          label={isAdjust ? 'Change in quantity' : 'Quantity received'}
          inputMode="numeric"
          hint={isAdjust ? 'Use a negative number to remove stock' : undefined}
          value={values.quantity}
          error={errors.quantity}
          onChange={Bind('quantity')}
        />
        {isAdjust ? <TextField label="Reason" value={values.reason} error={errors.reason} onChange={Bind('reason')} /> : null}
        <div className="inv-form__actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : isAdjust ? 'Record adjustment' : 'Receive'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
