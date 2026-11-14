import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import { AppError } from '../../shared/http';
import manifestJson from './module.manifest.json';

export const manifest = manifestJson as ModuleManifest;

/**
 * Authentication & Users (AUT) - SKELETON. Replace the placeholder route with real routes/services/repositories.
 * Public interface of this module = this file only (other modules must import nothing else).
 */
export function CreateModule(ctx: ModuleContext): ClinicModule {
  const router = ctx.http.CreateRouter();
  router.get('/auth/_status', ctx.http.RequireSession(), (_req, res) => {
    ctx.http.SendOk(res, { module: 'AUT', status: 'ok', implemented: false });
  });
  // Placeholder until US-AUT-001 is implemented: the login form shows a clear 'not implemented' message.
  router.post('/auth/login', (_req, _res, next) => next(AppError.NotImplemented('Login')));

  return { code: 'AUT', manifest, router };
}
