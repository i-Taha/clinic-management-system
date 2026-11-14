import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import manifestJson from './module.manifest.json';

export const manifest = manifestJson as ModuleManifest;

/**
 * Inventory / Pharmacy (INV) - SKELETON. Replace the placeholder route with real routes/services/repositories.
 * Public interface of this module = this file only (other modules must import nothing else).
 */
export function CreateModule(ctx: ModuleContext): ClinicModule {
  const router = ctx.http.CreateRouter();
  router.get('/inventory/_status', ctx.http.RequireSession(), (_req, res) => {
    ctx.http.SendOk(res, { module: 'INV', status: 'ok', implemented: false });
  });
  return { code: 'INV', manifest, router };
}
