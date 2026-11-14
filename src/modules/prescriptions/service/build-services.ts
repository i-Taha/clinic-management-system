import type { ModuleContext } from '../../../shared/module-api';
import { LabRepository } from '../repository/lab-repository';
import { PrescriptionRepository } from '../repository/prescription-repository';
import { AllergyCheckService } from './allergy-check-service';
import { CatalogueService } from './catalogue-service';
import { DispensePorts } from './dispense-ports';
import type { RxExternals } from './external-ports';
import { LabOrderService } from './lab-order-service';
import { LabResultService } from './lab-result-service';
import { PrescriptionQueryService } from './prescription-query-service';
import { PrescriptionService } from './prescription-service';
import type { RxDeps } from './rx-deps';

export interface RxServices {
  prescriptions: PrescriptionService;
  queries: PrescriptionQueryService;
  checker: AllergyCheckService;
  catalogue: CatalogueService;
  dispense: DispensePorts;
  labOrders: LabOrderService;
  labResults: LabResultService;
}

/** Composition of repositories and services for one module instance. `externals` is injectable for tests. */
export function BuildServices(ctx: ModuleContext, externals: RxExternals): RxServices {
  const deps: RxDeps = {
    ctx,
    externals,
    prescriptions: new PrescriptionRepository(ctx.crypto.cipher),
    labs: new LabRepository(ctx.crypto.cipher),
  };
  const checker = new AllergyCheckService(ctx, externals, deps.prescriptions);
  return {
    prescriptions: new PrescriptionService(deps, checker),
    queries: new PrescriptionQueryService(deps),
    checker,
    catalogue: new CatalogueService(deps),
    dispense: new DispensePorts(deps),
    labOrders: new LabOrderService(deps),
    labResults: new LabResultService(deps),
  };
}
