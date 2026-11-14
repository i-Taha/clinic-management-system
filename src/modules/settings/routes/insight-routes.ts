import type { Router } from 'express';
import type { ModuleContext } from '../../../shared/module-api';
import type { EncryptionStatusService } from '../service/encryption-status-service';
import type { RetentionService } from '../service/retention-service';
import { ActorFrom } from './route-helpers';

/** US-SET-006 (retention review) and US-SET-005 (encryption status). */
export function RegisterInsightRoutes(
  router: Router,
  ctx: ModuleContext,
  retention: RetentionService,
  encryption: EncryptionStatusService,
): void {
  const { Authorize, SendOk } = ctx.http;

  router.get('/retention/review', Authorize('settings.manage'), (req, res) => {
    SendOk(res, retention.Review(ActorFrom(req)));
  });

  router.get('/encryption/status', Authorize('settings.manage'), (req, res) => {
    SendOk(res, encryption.GetStatus(ActorFrom(req)));
  });
}
