import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import manifestJson from './module.manifest.json';
import { RegisterClinicalRoutes } from './routes/clinical-routes';
import { RegisterNoteRoutes } from './routes/note-routes';
import { RegisterVisitRoutes } from './routes/visit-routes';
import { BuildServices, type VisServices } from './service/build-services';
import type { ExternalPorts } from './types/external-ports';

export const manifest = manifestJson as ModuleManifest;

/** Builds the module against explicit ports (tests pass fakes; index.ts passes the real adapters). */
export function BuildVisitsModule(ctx: ModuleContext, ports: ExternalPorts): { module: ClinicModule; services: VisServices } {
  const services = BuildServices(ctx, ports);
  const router = ctx.http.CreateRouter();
  const routeDeps = { ctx, services };
  RegisterVisitRoutes(router, routeDeps);
  RegisterClinicalRoutes(router, routeDeps);
  RegisterNoteRoutes(router, routeDeps);
  return { module: { code: 'VIS', manifest, router }, services };
}
