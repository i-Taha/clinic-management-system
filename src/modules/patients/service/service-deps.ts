import type { ModuleContext } from '../../../shared/module-api';
import type { Db } from '../../../shared/db';
import type { AllergyRepository } from '../repository/allergy-repository';
import type { ConditionRepository } from '../repository/condition-repository';
import type { ConsentRepository } from '../repository/consent-repository';
import type { HistoryRepository } from '../repository/history-repository';
import type { PatientRepository } from '../repository/patient-repository';
import type { ViewerContext } from '../types/patient-types';
import { ToIsoDate } from '../validation/patient-rules';

/** Answers "does this patient have future appointments?" (BR-PAT-05). Wired by the integration pass (APT). */
export type FutureAppointmentCheck = (patientId: string) => boolean;

export interface PatientDeps {
  ctx: ModuleContext;
  patients: PatientRepository;
  allergies: AllergyRepository;
  conditions: ConditionRepository;
  consents: ConsentRepository;
  history: HistoryRepository;
  /** Mutable holder so APT can register its check after module construction. */
  futureAppointments: { Check: FutureAppointmentCheck };
}

export interface AuditDetails {
  action: string;
  entityType?: string;
  entityId?: string | null;
  summary?: string;
  reason?: string | null;
  outcome?: 'success' | 'denied' | 'failure';
}

/** Writes an audit row on `db` (call inside the business transaction). Summaries carry IDs/field names only (G-06). */
export function RecordAudit(deps: PatientDeps, db: Db, viewer: ViewerContext, details: AuditDetails): void {
  deps.ctx.ports.audit.Record(
    {
      action: details.action,
      entityType: details.entityType ?? 'patient',
      entityId: details.entityId ?? null,
      outcome: details.outcome ?? 'success',
      summary: details.summary ?? null,
      reason: details.reason ?? null,
      userId: viewer.userId,
      username: viewer.username ?? null,
      roleId: viewer.roleId ?? null,
      sourceIp: viewer.sourceIp ?? null,
    },
    db,
  );
}

export function Today(deps: PatientDeps): string {
  return ToIsoDate(deps.ctx.clock.Now());
}

export function RequireUserId(viewer: ViewerContext): string {
  if (!viewer.userId) throw new Error('A signed-in user is required for this operation');
  return viewer.userId;
}
