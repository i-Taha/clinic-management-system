import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import { BuildSubscriptions } from './events/rx-subscriptions';
import manifestJson from './module.manifest.json';
import { RegisterReportQueries } from './reports/report-queries';
import { RegisterLabRoutes } from './routes/lab-routes';
import { RegisterPrescriptionRoutes } from './routes/prescription-routes';
import { BuildServices, type RxServices } from './service/build-services';
import { CreateDefaultExternals } from './service/default-externals';
import type { RxExternals } from './service/external-ports';
import type { PrescriptionStatus } from './types/rx-types';

export const manifest = manifestJson as ModuleManifest;

export type { RxExternals, PrescriptionStatus };

let active: RxServices | null = null;

/**
 * Prescriptions & Lab Orders (RX, M5). Public interface of this module = this file only.
 * Provides the ports `prescriptionReader` and `prescriptionDispenseCallback` (consumed by INV).
 * `externals` lets tests inject fakes for PAT/VIS/INV/AUT; production uses their public index.ts files.
 */
export function CreateModule(ctx: ModuleContext, externals?: RxExternals): ClinicModule {
  RegisterReportQueries(ctx);
  const services = BuildServices(ctx, externals ?? CreateDefaultExternals());
  const router = ctx.http.CreateRouter();
  const deps = { ctx, services };
  RegisterPrescriptionRoutes(router, deps);
  RegisterLabRoutes(router, deps);
  active = services;
  return {
    code: 'RX',
    manifest,
    router,
    provides: {
      prescriptionReader: services.dispense.reader,
      prescriptionDispenseCallback: services.dispense.callback,
    },
    subscriptions: BuildSubscriptions(ctx, services.dispense),
    Shutdown() {
      if (active === services) active = null;
    },
  };
}
