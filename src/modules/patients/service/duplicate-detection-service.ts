import type { Db } from '../../../shared/db';
import type { DuplicateMatch, ViewerContext } from '../types/patient-types';
import type { DuplicateCheckInput } from '../validation/patient-schemas';
import type { PatientPresenter } from './patient-presenter';
import { RecordAudit, type PatientDeps } from './service-deps';

/**
 * Duplicate detection (US-PAT-004, BR-PAT-04): same last name AND date of birth, or the same phone number.
 * Advisory: the caller may continue with a recorded reason. Matching uses blind indexes only.
 */
export class DuplicateDetectionService {
  constructor(
    private readonly deps: PatientDeps,
    private readonly presenter: PatientPresenter,
  ) {}

  FindPossibleDuplicates(db: Db, probe: DuplicateCheckInput, viewer: ViewerContext): DuplicateMatch[] {
    const candidates = this.deps.patients.FindDuplicateCandidates(db, probe);
    const dtos = this.presenter.Many(
      db,
      candidates.map((candidate) => candidate.record),
      viewer,
    );
    return candidates.map((candidate, index) => ({
      patient: dtos[index] as DuplicateMatch['patient'],
      reasons: candidate.reasons,
    }));
  }

  /** Endpoint behaviour: look up matches and audit that a duplicate check ran (counts only, no PHI). */
  Check(probe: DuplicateCheckInput, viewer: ViewerContext): DuplicateMatch[] {
    return this.deps.ctx.WithTransaction((db) => {
      const matches = this.FindPossibleDuplicates(db, probe, viewer);
      RecordAudit(this.deps, db, viewer, {
        action: 'patient.duplicate_check',
        summary: `matches=${matches.length}`,
      });
      return matches;
    });
  }
}
