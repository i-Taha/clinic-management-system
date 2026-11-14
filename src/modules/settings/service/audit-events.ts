import type { AuditEventInput, AuditOutcome } from '../../../shared/contracts';
import type { ActorContext } from '../types/settings-types';

/** Builds a PHI-free audit event attributed to the acting Admin. */
export function BuildAuditEvent(
  actor: ActorContext,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  outcome: AuditOutcome = 'success',
): AuditEventInput {
  return {
    action,
    entityType,
    entityId,
    outcome,
    summary: summary.slice(0, 500),
    userId: actor.userId,
    username: actor.username,
    roleId: actor.roleId,
    sourceIp: actor.sourceIp,
  };
}
