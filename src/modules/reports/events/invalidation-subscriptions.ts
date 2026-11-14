import type { ClinicEventName } from '../../../shared/events';
import type { ModuleSubscription } from '../../../shared/module-api';
import type { DashboardService } from '../service/dashboard-service';

/** Events after which cached dashboards are stale (architecture 3.2: counters/dashboards refresh). */
export const INVALIDATION_EVENTS: readonly ClinicEventName[] = [
  'PatientRegistered',
  'PatientUpdated',
  'PatientDeactivated',
  'PatientReactivated',
  'AppointmentBooked',
  'AppointmentRescheduled',
  'AppointmentCancelled',
  'PatientCheckedIn',
  'VisitStarted',
  'VisitCompleted',
  'PrescriptionIssued',
  'PrescriptionCancelled',
  'DispensationRecorded',
  'StockLow',
  'StockNearExpiry',
  'InvoiceIssued',
  'InvoiceVoided',
  'PaymentRecorded',
  'RefundApproved',
];

/** One idempotent subscription per event: clearing the cache twice is harmless and no payload is read. */
export function BuildSubscriptions(dashboard: DashboardService): ModuleSubscription[] {
  return INVALIDATION_EVENTS.map(
    (event) => ({ event, handler: () => dashboard.Invalidate() }) as unknown as ModuleSubscription,
  );
}
