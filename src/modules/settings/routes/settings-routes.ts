import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { ModuleStateService } from '../service/module-state-service';
import type { SettingsService } from '../service/settings-service';
import { moduleCodeParams, moduleStateBody, updateSettingsBody } from '../validation/settings-schemas';
import { ActorFrom } from './route-helpers';

/** US-SET-001 (settings) and US-SET-002 (module switches). */
export function RegisterSettingsRoutes(
  router: Router,
  ctx: ModuleContext,
  settings: SettingsService,
  modules: ModuleStateService,
): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get('/settings', Authorize('settings.manage'), (_req, res) => {
    const items = settings.List();
    SendOk(res, { items, values: Object.fromEntries(items.map((item) => [item.key, item.value])) });
  });

  router.put(
    '/settings',
    Authorize('settings.manage'),
    Validate({ body: updateSettingsBody }),
    (req, res) => {
      const { body } = GetValidated<Record<string, unknown>>(req);
      const items = settings.Update(body, ActorFrom(req));
      SendOk(res, { items, values: Object.fromEntries(items.map((item) => [item.key, item.value])) });
    },
  );

  router.get('/modules', Authorize('modules.manage'), (_req, res) => {
    SendOk(res, { items: modules.List() });
  });

  router.put(
    '/modules/:code',
    Authorize('modules.manage'),
    Validate({ params: moduleCodeParams, body: moduleStateBody }),
    (req, res) => {
      const { params, body } = GetValidated<{ enabled: boolean }, unknown, { code: string }>(req);
      SendOk(res, modules.SetEnabled(params.code, body.enabled, ActorFrom(req)));
    },
  );
}
