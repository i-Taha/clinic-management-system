import { FormatNumber, NextCounterValue, type Db } from '../../../shared/db';
import { AppError } from '../../../shared/http';
import type { PatientDto, PatientRecord, ViewerContext } from '../types/patient-types';
import { ValidateBirthDate } from '../validation/patient-rules';
import type { CreatePatientInput, UpdatePatientInput } from '../validation/patient-schemas';
import type { DuplicateDetectionService } from './duplicate-detection-service';
import { CurrentFields, EffectiveChanges, ToPatientChanges, ToPatientFields } from './patient-field-mapper';
import type { PatientPresenter } from './patient-presenter';
import { RecordAudit, RequireUserId, Today, type PatientDeps } from './service-deps';

/** Registration, retrieval and editing of patients (US-PAT-001, 003, 008). */
export class PatientService {
  constructor(
    private readonly deps: PatientDeps,
    private readonly presenter: PatientPresenter,
    private readonly duplicates: DuplicateDetectionService,
  ) {}

  RegisterPatient(input: CreatePatientInput, viewer: ViewerContext): PatientDto {
    const actorId = RequireUserId(viewer);
    this.AssertBirthDate(input.birthDate);
    const { ctx, patients, consents, history } = this.deps;
    const dto = ctx.WithTransaction((db) => {
      const matches = this.duplicates.FindPossibleDuplicates(db, input, viewer);
      const overrideReason = this.ResolveDuplicateOverride(input, matches.length);
      if (matches.length > 0 && overrideReason === null) {
        throw AppError.Conflict('DUPLICATE_PATIENT', 'Possible duplicate patient found', { matches });
      }
      const id = ctx.ids.NewId();
      const now = ctx.clock.NowIso();
      const mrn = FormatNumber('MRN', NextCounterValue(db, 'mrn'));
      patients.Insert(db, { id, mrn, fields: ToPatientFields(input), actorId, now });
      if (input.privacyNoticeAck) {
        consents.Insert(db, {
          id: ctx.ids.NewId(),
          patientId: id,
          consentType: 'privacy_notice',
          documentVersion: input.privacyNoticeAck.documentVersion,
          method: input.privacyNoticeAck.method,
          recordedBy: actorId,
          now,
        });
      }
      RecordAudit(this.deps, db, viewer, { action: 'patient.create', entityId: id, summary: `mrn=${mrn}` });
      if (overrideReason !== null) {
        history.Insert(db, {
          id: ctx.ids.NewId(),
          patientId: id,
          changedAt: now,
          changedBy: actorId,
          fieldName: 'duplicateOverride',
          reason: overrideReason,
        });
        RecordAudit(this.deps, db, viewer, {
          action: 'patient.duplicate_override',
          entityId: id,
          summary: `matches=${matches.length}`,
          reason: overrideReason,
        });
      }
      return this.presenter.One(db, this.MustFind(db, id), viewer);
    });
    ctx.Publish('PatientRegistered', { patientId: dto.id });
    return dto;
  }

  GetPatient(patientId: string, viewer: ViewerContext, via = 'api'): PatientDto {
    return this.deps.ctx.WithTransaction((db) => {
      const record = this.MustFind(db, patientId);
      const dto = this.presenter.One(db, record, viewer);
      RecordAudit(this.deps, db, viewer, {
        action: 'patient.read',
        entityId: patientId,
        summary: `view=${dto.view};via=${via}`,
      });
      return dto;
    });
  }

  /** Returns null when the patient does not exist (public interface behaviour). */
  FindPatientOrNull(patientId: string, viewer: ViewerContext, via: string): PatientDto | null {
    const exists = this.deps.patients.FindExistence(this.deps.ctx.db, patientId).exists;
    return exists ? this.GetPatient(patientId, viewer, via) : null;
  }

  UpdatePatient(patientId: string, input: UpdatePatientInput, viewer: ViewerContext): PatientDto {
    const actorId = RequireUserId(viewer);
    if (input.birthDate !== undefined) this.AssertBirthDate(input.birthDate);
    const { ctx, patients, history } = this.deps;
    const outcome = ctx.WithTransaction((db) => {
      const current = this.MustFind(db, patientId);
      if (input.expectedUpdatedAt !== undefined && input.expectedUpdatedAt !== current.updatedAt) {
        throw AppError.Conflict(
          'CONFLICT',
          'This patient was changed by someone else. Reload and try again.',
        );
      }
      const currentFields = CurrentFields(current);
      const changes = EffectiveChanges(currentFields, ToPatientChanges(input));
      const fieldNames = Object.keys(changes);
      if (fieldNames.length === 0) return { dto: this.presenter.One(db, current, viewer), changed: false };

      const now = ctx.clock.NowIso();
      const applied = patients.ApplyChanges(db, {
        id: patientId,
        changes,
        merged: { ...currentFields, ...changes },
        actorId,
        now,
        expectedUpdatedAt: current.updatedAt,
      });
      if (!applied) throw AppError.Conflict('CONFLICT', 'This patient was changed by someone else.');
      for (const fieldName of fieldNames) {
        history.Insert(db, {
          id: ctx.ids.NewId(),
          patientId,
          changedAt: now,
          changedBy: actorId,
          fieldName,
          reason: input.reason ?? null,
        });
      }
      RecordAudit(this.deps, db, viewer, {
        action: 'patient.update',
        entityId: patientId,
        summary: `fields=${fieldNames.join(',')}`,
        reason: input.reason ?? null,
      });
      return { dto: this.presenter.One(db, this.MustFind(db, patientId), viewer), changed: true };
    });
    if (outcome.changed) ctx.Publish('PatientUpdated', { patientId });
    return outcome.dto;
  }

  private MustFind(db: Db, patientId: string): PatientRecord {
    const record = this.deps.patients.FindById(db, patientId);
    if (!record) throw AppError.NotFound('Patient not found');
    return record;
  }

  private AssertBirthDate(birthDate: string): void {
    const message = ValidateBirthDate(birthDate, Today(this.deps));
    if (message) throw AppError.Validation('Validation failed', { birthDate: [message] });
  }

  private ResolveDuplicateOverride(input: CreatePatientInput, matchCount: number): string | null {
    if (matchCount === 0 || input.confirmNotDuplicate !== true) return null;
    if (!input.duplicateReason) {
      throw AppError.Validation('Validation failed', {
        duplicateReason: ['A reason is required to register a possible duplicate'],
      });
    }
    return input.duplicateReason;
  }
}
