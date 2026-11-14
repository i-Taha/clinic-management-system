import type { ModuleSubscription } from '../../../shared/module-api';
import type { AptServices } from '../service/apt-services';
import { SYSTEM_ACTOR, type AppointmentStatus } from '../types/appointment-types';

/**
 * Moves the linked appointment when VIS starts or completes a visit. Handlers are idempotent: a repeat delivery finds
 * the target status and does nothing; a move the state machine does not allow is logged and skipped (never thrown).
 */
function Advance(
  services: AptServices,
  appointmentId: string | null,
  target: AppointmentStatus,
  source: string,
): void {
  if (!appointmentId) return;
  try {
    services.status.Transition(appointmentId, target, SYSTEM_ACTOR);
  } catch (error) {
    services.deps.ctx.logger.Warn('appointment status not updated from visit event', {
      source,
      appointmentId,
      reason: error instanceof Error ? error.message : 'unknown',
    });
  }
}

export function CreateVisitSubscriptions(services: AptServices): ModuleSubscription[] {
  const started: ModuleSubscription<'VisitStarted'> = {
    event: 'VisitStarted',
    handler: (payload) => Advance(services, payload.appointmentId, 'in_consultation', 'VisitStarted'),
  };
  const completed: ModuleSubscription<'VisitCompleted'> = {
    event: 'VisitCompleted',
    handler: (payload) => Advance(services, payload.appointmentId, 'completed', 'VisitCompleted'),
  };
  return [started, completed] as unknown as ModuleSubscription[];
}
