import type { ModuleSubscription } from '../../../shared/module-api';
import { RecordAudit } from '../service/apt-deps';
import type { AptServices } from '../service/apt-services';
import { SYSTEM_ACTOR } from '../types/appointment-types';

/**
 * PatientDeactivated: new bookings are already blocked by BR-APT-08 (checked live against PAT). Future appointments
 * are flagged: lists show `patientInactive`, and this handler writes an audit row so staff can follow up.
 * Nothing is cancelled automatically.
 */
export function CreatePatientDeactivatedSubscription(services: AptServices): ModuleSubscription {
  const subscription: ModuleSubscription<'PatientDeactivated'> = {
    event: 'PatientDeactivated',
    handler: ({ patientId }) => {
      const { deps } = services;
      const future = deps.appointments.ListFutureActiveForPatient(deps.ctx.db, patientId, deps.ctx.clock.NowIso());
      if (future.length === 0) return;
      RecordAudit(deps, deps.ctx.db, SYSTEM_ACTOR, {
        action: 'appointment.patient_deactivated_flagged',
        entityType: 'patient',
        entityId: patientId,
        summary: `futureAppointments=${future.length}`,
      });
    },
  };
  return subscription as unknown as ModuleSubscription;
}
