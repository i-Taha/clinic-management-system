import type { Db } from '../../../shared/db';
import type { PatientDto, PatientRecord, ViewerContext } from '../types/patient-types';
import type { PatientMaskingService } from './patient-masking-service';
import { Today, type PatientDeps } from './service-deps';

/** Turns decrypted records into viewer-appropriate DTOs (masking + privacy-notice flag). */
export class PatientPresenter {
  constructor(
    private readonly deps: PatientDeps,
    readonly masking: PatientMaskingService,
  ) {}

  Many(db: Db, records: PatientRecord[], viewer: ViewerContext): PatientDto[] {
    const view = this.masking.MaskFor(viewer.permissions);
    const today = Today(this.deps);
    const acknowledged = this.deps.consents.FindAcknowledged(
      db,
      records.map((record) => record.id),
    );
    return records.map((record) =>
      this.masking.ToDto(record, view, { today, privacyNoticeAcknowledged: acknowledged.has(record.id) }),
    );
  }

  One(db: Db, record: PatientRecord, viewer: ViewerContext): PatientDto {
    return this.Many(db, [record], viewer)[0] as PatientDto;
  }
}
