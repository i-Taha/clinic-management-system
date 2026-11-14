import { AppError } from '../../../shared/http';
import type { Db } from '../../../shared/db';
import type { AptDeps } from './apt-deps';

export interface ConflictQuery {
  patientId: string;
  doctorId: string;
  startAt: string;
  endAt: string;
}

export const SLOT_CONFLICT_MESSAGE =
  'This time is no longer available for the selected doctor. Please choose another slot.';
export const PATIENT_CONFLICT_MESSAGE = 'The patient already has an appointment at an overlapping time.';

/**
 * BR-APT-02 / BR-APT-03. Must be called inside the booking transaction (same `db` handle) so that the check and the
 * insert are atomic; the partial unique index on (doctor_id, start_at) is the hard backstop.
 */
export class ConflictService {
  constructor(private readonly deps: AptDeps) {}

  CheckConflicts(db: Db, query: ConflictQuery): void {
    const { appointments } = this.deps;
    if (appointments.FindDoctorOverlap(db, query.doctorId, query.startAt, query.endAt)) {
      throw AppError.Conflict('SLOT_CONFLICT', SLOT_CONFLICT_MESSAGE);
    }
    if (appointments.FindPatientOverlap(db, query.patientId, query.startAt, query.endAt)) {
      throw AppError.Conflict('PATIENT_CONFLICT', PATIENT_CONFLICT_MESSAGE);
    }
  }
}
