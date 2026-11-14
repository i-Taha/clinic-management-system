import { Button, SimulatedBadge } from '../../../shared/ui-kit';
import type { InvoiceLine, Payment } from './billing-api';
import { FormatCents, FormatDate } from './money';

export function BuildLineColumns(canRemove: boolean, onRemove: (line: InvoiceLine) => void) {
  return [
    { key: 'description', header: 'Service', Cell: (row: InvoiceLine) => row.description },
    { key: 'quantity', header: 'Qty', Cell: (row: InvoiceLine) => row.quantity },
    { key: 'unit', header: 'Unit price', Cell: (row: InvoiceLine) => FormatCents(row.unitPriceCents) },
    { key: 'total', header: 'Line total', Cell: (row: InvoiceLine) => FormatCents(row.lineTotalCents) },
    {
      key: 'actions',
      header: 'Actions',
      Cell: (row: InvoiceLine) => (canRemove ? <Button variant="ghost" onClick={() => onRemove(row)}>Remove</Button> : null),
    },
  ];
}

export function BuildPaymentColumns() {
  return [
    { key: 'receipt', header: 'Receipt', Cell: (row: Payment) => row.receiptNumber },
    { key: 'method', header: 'Method', Cell: (row: Payment) => (row.isSimulated ? <span>Card <SimulatedBadge /></span> : 'Cash') },
    { key: 'amount', header: 'Amount', Cell: (row: Payment) => FormatCents(row.amountCents) },
    { key: 'refunded', header: 'Refunded', Cell: (row: Payment) => FormatCents(row.refundedCents) },
    { key: 'date', header: 'Date', Cell: (row: Payment) => FormatDate(row.receivedAt) },
  ];
}
