import { Badge, type BadgeKind } from '../../../shared/ui-kit';
import type { PrescriptionStatus } from './rx-api';

function KindOf(status: PrescriptionStatus): BadgeKind {
  switch (status) {
    case 'issued':
      return 'info';
    case 'partially_dispensed':
      return 'warning';
    case 'dispensed':
      return 'success';
    case 'cancelled':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function StatusBadge({ status }: { status: PrescriptionStatus }) {
  return <Badge kind={KindOf(status)}>{status.replace('_', ' ')}</Badge>;
}
