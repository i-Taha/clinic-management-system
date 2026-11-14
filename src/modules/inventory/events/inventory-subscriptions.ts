import type { ModuleContext, ModuleSubscription } from '../../../shared/module-api';
import type { WorklistService } from '../service/worklist-service';

/**
 * Consumes PrescriptionIssued: drops the cached dispense worklist so the new prescription shows up on the next read.
 * Idempotent (invalidating twice is harmless); only the prescription id is logged.
 */
export function BuildSubscriptions(ctx: ModuleContext, worklist: WorklistService): ModuleSubscription[] {
  const onIssued: ModuleSubscription<'PrescriptionIssued'> = {
    event: 'PrescriptionIssued',
    handler: (payload) => {
      worklist.Invalidate();
      ctx.logger.Debug('inventory: worklist refreshed', { prescriptionId: payload.prescriptionId });
    },
  };
  // The registry stores handlers for all events in one list; the event name above keeps the payload type safe.
  return [onIssued as unknown as ModuleSubscription];
}
