import { useContext, useState } from 'react';
import { Banner, Button, SelectField, TextField, ToastContext } from '../../../shared/ui-kit';
import { ListServices, UpdateInvoice, type InvoiceDetail, type LineInput } from './billing-api';
import { ToMessage, ToWholeNumber } from './form-errors';
import { CentsToInput, FormatCents, ParseDollarsToCents } from './money';
import { useLoad } from './use-load';

function ToInputs(invoice: InvoiceDetail): LineInput[] {
  return invoice.lines.flatMap((line) => (line.serviceId ? [{ serviceId: line.serviceId, quantity: line.quantity }] : []));
}

/** Draft-only editing: add or remove services and set the discount. Totals are computed by the server. */
export function InvoiceLinesEditor({ invoice, onChanged }: { invoice: InvoiceDetail; onChanged: (next: InvoiceDetail) => void }) {
  const toast = useContext(ToastContext);
  const services = useLoad(() => ListServices(true), 'active-services');
  const [serviceId, setServiceId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [discount, setDiscount] = useState(CentsToInput(invoice.discountCents));
  const [reason, setReason] = useState(invoice.discountReason ?? '');
  const [error, setError] = useState<string | null>(null);

  async function Save(changes: Parameters<typeof UpdateInvoice>[1]): Promise<void> {
    try {
      onChanged(await UpdateInvoice(invoice.id, changes));
      setError(null);
    } catch (cause) {
      setError(ToMessage(cause, 'Could not update the invoice'));
    }
  }

  function AddLine(): void {
    const count = ToWholeNumber(quantity);
    if (!serviceId || !Number.isInteger(count) || count < 1) {
      setError('Choose a service and a whole quantity of 1 or more');
      return;
    }
    void Save({ lines: [...ToInputs(invoice), { serviceId, quantity: count }] });
  }

  function ApplyDiscount(): void {
    const cents = ParseDollarsToCents(discount);
    if (Number.isNaN(cents)) {
      setError('Enter the discount as an amount such as 5 or 5.50');
      return;
    }
    if (cents > 0 && !reason.trim()) {
      setError('A reason is required for a discount');
      return;
    }
    void Save({ discountCents: cents, discountReason: cents > 0 ? reason.trim() : null });
    toast.Show('Discount updated', 'info');
  }

  return (
    <div className="bil-editor-block">
      {error ? <Banner kind="error">{error}</Banner> : null}
      <div className="bil-toolbar">
        <SelectField
          label="Service"
          placeholder="Choose a service"
          value={serviceId}
          options={(services.data ?? []).map((service) => ({ value: service.id, label: `${service.code} - ${service.name} (${FormatCents(service.priceCents)})` }))}
          onChange={(e) => setServiceId(e.target.value)}
        />
        <TextField label="Quantity" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        <Button onClick={AddLine}>Add service</Button>
      </div>
      <div className="bil-toolbar">
        <TextField label="Discount (USD)" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} />
        <TextField label="Discount reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button variant="secondary" onClick={ApplyDiscount}>Apply discount</Button>
      </div>
    </div>
  );
}

/** The invoice's lines as request input, without the line at `index`. */
export function LinesWithout(invoice: InvoiceDetail, index: number): LineInput[] {
  return ToInputs(invoice).filter((_, position) => position !== index);
}
