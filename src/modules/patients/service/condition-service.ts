import { NormalizeForIndex } from '../../../shared/crypto';
import { AppError } from '../../../shared/http';
import type { Db } from '../../../shared/db';
import type { ConditionDto } from '../types/clinical-types';
import type { ViewerContext } from '../types/patient-types';
import type { AddConditionInput, UpdateConditionInput } from '../validation/clinical-schemas';
import { RecordAudit, RequireUserId, type PatientDeps } from './service-deps';

const ENTITY = 'patient_condition';

/** Chronic conditions as free text entered by the clinician (US-PAT-005). No diagnosis codes are supplied (G-12). */
export class ConditionService {
  constructor(private readonly deps: PatientDeps) {}

  ListConditions(patientId: string, viewer: ViewerContext): ConditionDto[] {
    return this.deps.ctx.WithTransaction((db) => {
      this.AssertPatient(db, patientId);
      const items = this.deps.conditions.ListForPatient(db, patientId);
      RecordAudit(this.deps, db, viewer, {
        action: 'condition.read',
        entityType: ENTITY,
        entityId: patientId,
        summary: `entries=${items.length}`,
      });
      return items;
    });
  }

  AddCondition(patientId: string, input: AddConditionInput, viewer: ViewerContext): ConditionDto {
    const actorId = RequireUserId(viewer);
    this.AssertOnsetYear(input.onsetYear);
    const { ctx, conditions } = this.deps;
    return ctx.WithTransaction((db) => {
      this.AssertPatient(db, patientId);
      this.AssertNotDuplicate(conditions.ListForPatient(db, patientId), input.condition);
      const id = ctx.ids.NewId();
      conditions.Insert(db, {
        id,
        patientId,
        condition: input.condition,
        onsetYear: input.onsetYear ?? null,
        recordedBy: actorId,
        now: ctx.clock.NowIso(),
      });
      RecordAudit(this.deps, db, viewer, {
        action: 'condition.create',
        entityType: ENTITY,
        entityId: id,
        summary: `patientId=${patientId}`,
      });
      return conditions.FindById(db, patientId, id) as ConditionDto;
    });
  }

  UpdateCondition(
    patientId: string,
    conditionId: string,
    input: UpdateConditionInput,
    viewer: ViewerContext,
  ): ConditionDto {
    RequireUserId(viewer);
    this.AssertOnsetYear(input.onsetYear);
    const { ctx, conditions } = this.deps;
    return ctx.WithTransaction((db) => {
      const current = conditions.FindById(db, patientId, conditionId);
      if (!current) throw AppError.NotFound('Condition not found');
      const reactivates = (input.status ?? current.status) === 'active';
      if (reactivates && (input.condition !== undefined || current.status === 'resolved')) {
        const others = conditions.ListForPatient(db, patientId).filter((item) => item.id !== conditionId);
        this.AssertNotDuplicate(others, input.condition ?? current.condition);
      }
      conditions.Update(db, { id: conditionId, ...input, now: ctx.clock.NowIso() });
      RecordAudit(this.deps, db, viewer, {
        action: 'condition.update',
        entityType: ENTITY,
        entityId: conditionId,
        summary: `patientId=${patientId};fields=${Object.keys(input).join(',')}`,
      });
      return conditions.FindById(db, patientId, conditionId) as ConditionDto;
    });
  }

  private AssertPatient(db: Db, patientId: string): void {
    if (!this.deps.patients.FindExistence(db, patientId).exists) throw AppError.NotFound('Patient not found');
  }

  private AssertOnsetYear(year: number | null | undefined): void {
    if (year !== null && year !== undefined && year > this.deps.ctx.clock.Now().getUTCFullYear()) {
      throw AppError.Validation('Validation failed', { onsetYear: ['Onset year cannot be in the future'] });
    }
  }

  private AssertNotDuplicate(items: ConditionDto[], condition: string): void {
    const key = NormalizeForIndex(condition);
    if (items.some((item) => item.status === 'active' && NormalizeForIndex(item.condition) === key)) {
      throw AppError.Conflict('DUPLICATE_CONDITION', 'This condition is already recorded');
    }
  }
}
