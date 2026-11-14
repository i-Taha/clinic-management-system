import { AppError } from '../../../shared/http';
import type { Db } from '../../../shared/db';
import type { ConsentDto, PrivacyNoticeInfo } from '../types/clinical-types';
import type { ViewerContext } from '../types/patient-types';
import type { AddConsentInput } from '../validation/clinical-schemas';
import { RecordAudit, RequireUserId, type PatientDeps } from './service-deps';

const ENTITY = 'patient_consent';

/** Setting keys for the clinic-supplied notice (placeholder: the clinic provides and approves the text, G-12). */
export const PRIVACY_NOTICE_VERSION_KEY = 'patients.privacyNotice.version';
export const PRIVACY_NOTICE_TEXT_KEY = 'patients.privacyNotice.text';

/** Privacy-notice (and other) acknowledgment records: who, when, which version (US-PAT-007, BR-PAT-06). */
export class ConsentService {
  constructor(private readonly deps: PatientDeps) {}

  GetPrivacyNotice(): PrivacyNoticeInfo {
    const { settings } = this.deps.ctx.ports;
    const version = String(settings.GetSettingOr(PRIVACY_NOTICE_VERSION_KEY, '')).trim();
    const text = String(settings.GetSettingOr(PRIVACY_NOTICE_TEXT_KEY, '')).trim();
    return { version, text, configured: version !== '' && text !== '' };
  }

  ListConsents(patientId: string, viewer: ViewerContext): ConsentDto[] {
    return this.deps.ctx.WithTransaction((db) => {
      this.AssertPatient(db, patientId);
      const items = this.deps.consents.ListForPatient(db, patientId);
      RecordAudit(this.deps, db, viewer, {
        action: 'consent.read',
        entityType: ENTITY,
        entityId: patientId,
        summary: `entries=${items.length}`,
      });
      return items;
    });
  }

  AddConsent(patientId: string, input: AddConsentInput, viewer: ViewerContext): ConsentDto {
    const actorId = RequireUserId(viewer);
    const { ctx, consents } = this.deps;
    return ctx.WithTransaction((db) => {
      this.AssertPatient(db, patientId);
      const id = ctx.ids.NewId();
      consents.Insert(db, { id, patientId, ...input, recordedBy: actorId, now: ctx.clock.NowIso() });
      RecordAudit(this.deps, db, viewer, {
        action: 'consent.create',
        entityType: ENTITY,
        entityId: id,
        summary: `patientId=${patientId};type=${input.consentType};version=${input.documentVersion}`,
      });
      return consents.FindById(db, patientId, id) as ConsentDto;
    });
  }

  RevokeConsent(patientId: string, consentId: string, viewer: ViewerContext): ConsentDto {
    RequireUserId(viewer);
    const { ctx, consents } = this.deps;
    return ctx.WithTransaction((db) => {
      const current = consents.FindById(db, patientId, consentId);
      if (!current) throw AppError.NotFound('Consent not found');
      if (current.revokedAt) throw AppError.Conflict('INVALID_STATE', 'This consent is already revoked');
      consents.Revoke(db, consentId, ctx.clock.NowIso());
      RecordAudit(this.deps, db, viewer, {
        action: 'consent.revoke',
        entityType: ENTITY,
        entityId: consentId,
        summary: `patientId=${patientId};type=${current.consentType}`,
      });
      return consents.FindById(db, patientId, consentId) as ConsentDto;
    });
  }

  private AssertPatient(db: Db, patientId: string): void {
    if (!this.deps.patients.FindExistence(db, patientId).exists) throw AppError.NotFound('Patient not found');
  }
}
