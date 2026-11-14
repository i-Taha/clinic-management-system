import { Badge, type BadgeKind } from '../../../shared/ui-kit';
import type { InvoiceStatus } from './billing-api';

function Describe(status: InvoiceStatus): { text: string; kind: BadgeKind } {
  switch (status) {
    case 'draft':
      return { text: 'Draft', kind: 'neutral' };
    case 'issued':
      return { text: 'Issued', kind: 'info' };
    case 'partially_paid':
      return { text: 'Partially paid', kind: 'warning' };
    case 'paid':
      return { text: 'Paid', kind: 'success' };
    case 'void':
      return { text: 'Void', kind: 'danger' };
  }
}

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  const { text, kind } = Describe(status);
  return <Badge kind={kind}>{text}</Badge>;
}
