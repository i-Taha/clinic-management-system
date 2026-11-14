import { AppError } from '../../../shared/http';
import type { HistoryEntryDto, ViewerContext } from '../types/patient-types';
import { RecordAudit, type PatientDeps } from './service-deps';

/** Change history reader (US-PAT-003 / BR-PAT-08): who changed which field, when. Reads are audited. */
export class PatientHistoryService {
  constructor(private readonly deps: PatientDeps) {}

  ListHistory(patientId: string, viewer: ViewerContext): HistoryEntryDto[] {
    const { ctx, patients, history } = this.deps;
    return ctx.WithTransaction((db) => {
      if (!patients.FindExistence(db, patientId).exists) throw AppError.NotFound('Patient not found');
      const entries = history.ListForPatient(db, patientId);
      RecordAudit(this.deps, db, viewer, {
        action: 'patient.history.read',
        entityId: patientId,
        summary: `entries=${entries.length}`,
      });
      return entries;
    });
  }
}
