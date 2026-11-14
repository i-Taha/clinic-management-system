import type { AuditEventInput } from '../../../shared/contracts';
import { AppError } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { LabRepository } from '../repository/lab-repository';
import type { PrescriptionRepository } from '../repository/prescription-repository';
import type { Actor } from '../types/rx-types';
import type { RxExternals, ViewerInfo } from './external-ports';

/** Everything the services share. */
export interface RxDeps {
  ctx: ModuleContext;
  externals: RxExternals;
  prescriptions: PrescriptionRepository;
  labs: LabRepository;
}

/** PHI-free audit event: IDs and field NAMES only (G-06). */
export function BuildAudit(
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  outcome: AuditEventInput['outcome'] = 'success',
  reason?: string,
): AuditEventInput {
  return {
    action,
    entityType,
    entityId,
    outcome,
    summary,
    reason: reason ?? null,
    userId: actor.userId,
    username: actor.username,
    roleId: actor.roleId,
    sourceIp: actor.sourceIp,
    breakGlassId: actor.breakGlassId,
  };
}

export function ViewerOf(actor: Actor): ViewerInfo {
  return {
    userId: actor.userId,
    username: actor.username,
    roleId: actor.roleId,
    sourceIp: actor.sourceIp,
    permissions: actor.permissions,
  };
}

/** Runs a call into another module; any failure becomes a safe 503 (fail closed, no internals leaked). */
export function Dependency<T>(ctx: ModuleContext, name: string, call: () => T): T {
  try {
    return call();
  } catch (error) {
    if (error instanceof AppError) throw error;
    ctx.logger.Warn('rx: dependency unavailable', {
      dependency: name,
      error: error instanceof Error ? error.message : 'unknown',
    });
    throw new AppError(503, 'DEPENDENCY_UNAVAILABLE', `The ${name} service is not available right now`);
  }
}
