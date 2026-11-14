import type { ModuleContext, ModuleSubscription } from '../../../shared/module-api';
import type { DispensePorts } from '../service/dispense-ports';

/**
 * Consumes DispensationRecorded. The quantity itself is applied synchronously through the dispense callback inside
 * INV's transaction; this handler only reconciles the prescription status from its lines. Idempotent: replays change
 * nothing, so a duplicate event can never double count (BR-INV-07).
 */
export function BuildSubscriptions(ctx: ModuleContext, ports: DispensePorts): ModuleSubscription[] {
  const onRecorded: ModuleSubscription<'DispensationRecorded'> = {
    event: 'DispensationRecorded',
    handler: (payload) => {
      const changed = ports.Reconcile(payload.prescriptionLineId);
      if (changed) ctx.logger.Info('rx: prescription status reconciled', { lineId: payload.prescriptionLineId });
    },
  };
  return [onRecorded as unknown as ModuleSubscription];
}
