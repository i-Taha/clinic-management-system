import { Button } from '../../../shared/ui-kit';
import type { InvoiceDetail } from './billing-api';

export type InvoiceDialog = 'pay' | 'refund' | 'void';

interface InvoiceActionsProps {
  invoice: InvoiceDetail;
  permissions: string[];
  onIssue: () => void;
  onOpen: (dialog: InvoiceDialog) => void;
}

/** Buttons for the invoice's next steps; each is shown only when the state and the caller's permissions allow it. */
export function InvoiceActions({ invoice, permissions, onIssue, onOpen }: InvoiceActionsProps) {
  const can = (permission: string): boolean => permissions.includes(permission);
  const isOpenForPayment = invoice.status === 'issued' || invoice.status === 'partially_paid';
  return (
    <div className="bil-toolbar">
      {invoice.status === 'draft' && can('invoices.issue') ? <Button onClick={onIssue}>Issue invoice</Button> : null}
      {isOpenForPayment && can('payments.record') ? <Button onClick={() => onOpen('pay')}>Record payment</Button> : null}
      {can('refunds.request') && invoice.payments.length > 0 ? (
        <Button variant="secondary" onClick={() => onOpen('refund')}>Request refund</Button>
      ) : null}
      {can('invoices.void') && invoice.status !== 'void' && invoice.paidCents === 0 ? (
        <Button variant="danger" onClick={() => onOpen('void')}>Void</Button>
      ) : null}
    </div>
  );
}
