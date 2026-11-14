import type { ModuleContext, ModuleSubscription } from '../../../shared/module-api';
import type { InvoiceService } from '../service/invoice-service';

/**
 * Consumes VisitCompleted: creates a DRAFT invoice shell for the visit. Idempotent (keyed by visit id): a repeated
 * event, or a visit that already has an invoice, creates nothing. Only IDs are logged.
 */
export function BuildSubscriptions(ctx: ModuleContext, invoices: InvoiceService): ModuleSubscription[] {
  const onCompleted: ModuleSubscription<'VisitCompleted'> = {
    event: 'VisitCompleted',
    handler: (payload) => {
      const invoiceId = invoices.CreateShellForVisit(payload.visitId, payload.patientId);
      ctx.logger.Debug('billing: visit completed handled', { visitId: payload.visitId, created: invoiceId !== null });
    },
  };
  // The registry stores handlers for all events in one list; the event name above keeps the payload type safe.
  return [onCompleted as unknown as ModuleSubscription];
}
