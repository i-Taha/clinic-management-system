import { AppError } from '../../../shared/http';
import type { PatientDto, ViewerContext } from '../types/patient-types';
import type { PatientPresenter } from './patient-presenter';
import { RecordAudit, RequireUserId, type PatientDeps } from './service-deps';

/** Soft deactivate / reactivate (US-PAT-006, G-07). Nothing is ever deleted; history and data stay intact. */
export class PatientStatusService {
  constructor(
    private readonly deps: PatientDeps,
    private readonly presenter: PatientPresenter,
  ) {}

  Deactivate(patientId: string, reason: string, viewer: ViewerContext): PatientDto {
    const dto = this.Change(patientId, false, reason, viewer);
    this.deps.ctx.Publish('PatientDeactivated', { patientId });
    return dto;
  }

  Reactivate(patientId: string, reason: string | undefined, viewer: ViewerContext): PatientDto {
    const dto = this.Change(patientId, true, reason ?? null, viewer);
    this.deps.ctx.Publish('PatientReactivated', { patientId });
    return dto;
  }

  private Change(
    patientId: string,
    active: boolean,
    reason: string | null,
    viewer: ViewerContext,
  ): PatientDto {
    const actorId = RequireUserId(viewer);
    const { ctx, patients, history, futureAppointments } = this.deps;
    return ctx.WithTransaction((db) => {
      const current = patients.FindById(db, patientId);
      if (!current) throw AppError.NotFound('Patient not found');
      if (current.isActive === active) {
        throw AppError.Conflict(
          'INVALID_STATE',
          active ? 'Patient is already active' : 'Patient is already inactive',
        );
      }
      if (!active && futureAppointments.Check(patientId)) {
        throw AppError.BusinessRule(
          'BR-PAT-05',
          'This patient has future appointments. Cancel them before deactivating.',
        );
      }
      const now = ctx.clock.NowIso();
      patients.SetActive(db, { id: patientId, active, reason, actorId, now });
      history.Insert(db, {
        id: ctx.ids.NewId(),
        patientId,
        changedAt: now,
        changedBy: actorId,
        fieldName: 'isActive',
        reason,
      });
      RecordAudit(this.deps, db, viewer, {
        action: active ? 'patient.reactivate' : 'patient.deactivate',
        entityId: patientId,
        reason,
      });
      const updated = patients.FindById(db, patientId);
      return this.presenter.One(db, updated ?? current, viewer);
    });
  }
}
