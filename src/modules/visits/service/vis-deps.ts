import type { AuditEventInput } from '../../../shared/contracts';
import { AppError } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { AddendumRepository } from '../repository/addendum-repository';
import type { DiagnosisRepository } from '../repository/diagnosis-repository';
import type { Icd10Repository } from '../repository/icd10-repository';
import type { NoteRepository } from '../repository/note-repository';
import type { VisitRepository } from '../repository/visit-repository';
import type { VitalsRepository } from '../repository/vitals-repository';
import type { ExternalPorts } from '../types/external-ports';
import type { Actor, VisitRow } from '../types/visit-types';

/** Everything the services share: module context, repositories and the external ports. */
export interface VisDeps {
  ctx: ModuleContext;
  ports: ExternalPorts;
  visits: VisitRepository;
  vitals: VitalsRepository;
  diagnoses: DiagnosisRepository;
  icd10: Icd10Repository;
  notes: NoteRepository;
  addenda: AddendumRepository;
}

/** Builds a PHI-free audit event (IDs and field names only, G-06). */
export function BuildAudit(
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  outcome: AuditEventInput['outcome'] = 'success',
): AuditEventInput {
  return {
    action,
    entityType,
    entityId,
    outcome,
    summary,
    userId: actor.userId,
    username: actor.username,
    roleId: actor.roleId,
    sourceIp: actor.sourceIp,
  };
}

/** The visit, or 404. */
export function RequireVisit(deps: VisDeps, visitId: string): VisitRow {
  const visit = deps.visits.FindById(visitId);
  if (!visit) throw AppError.NotFound('Visit not found');
  return visit;
}

/** The visit, which must still be open (clinical content of a completed visit is read-only). */
export function RequireOpenVisit(deps: VisDeps, visitId: string): VisitRow {
  const visit = RequireVisit(deps, visitId);
  if (visit.status !== 'open') {
    throw AppError.Conflict('INVALID_STATE', 'The visit is completed and can no longer be changed');
  }
  return visit;
}

/** Runs a lookup in another module; any failure degrades to null instead of failing the request (G-26). */
export function OrNull<T>(lookup: () => T | null): T | null {
  try {
    return lookup();
  } catch {
    return null;
  }
}

/** Doctor name for display; null when the staff profile is unavailable. */
export function DoctorNameOf(deps: VisDeps, doctorId: string): string | null {
  return OrNull(() => deps.ports.staff.GetStaffProfile(doctorId)?.displayName ?? null);
}
