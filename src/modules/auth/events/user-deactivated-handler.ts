import type { ModuleSubscription } from '../../../shared/module-api';
import type { SessionService } from '../service/session-service';

/**
 * Consumes UserDeactivated (also emitted by this module): revokes every open session of the user. Idempotent, so
 * it is safe even though UserService already revoked them inside the deactivation transaction.
 */
export function CreateUserDeactivatedSubscription(
  sessions: SessionService,
): ModuleSubscription<'UserDeactivated'> {
  return {
    event: 'UserDeactivated',
    handler: (payload) => {
      sessions.RevokeAllForUser(payload.userId, 'deactivated');
    },
  };
}
