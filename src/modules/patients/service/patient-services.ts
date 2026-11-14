import type { ModuleContext } from '../../../shared/module-api';
import { AllergyRepository } from '../repository/allergy-repository';
import { ConditionRepository } from '../repository/condition-repository';
import { ConsentRepository } from '../repository/consent-repository';
import { HistoryRepository } from '../repository/history-repository';
import { PatientRepository } from '../repository/patient-repository';
import { AllergyService } from './allergy-service';
import { ConditionService } from './condition-service';
import { ConsentService } from './consent-service';
import { DuplicateDetectionService } from './duplicate-detection-service';
import { PatientHistoryService } from './patient-history-service';
import { PatientMaskingService } from './patient-masking-service';
import { PatientPresenter } from './patient-presenter';
import { PatientSearchService } from './patient-search-service';
import { PatientService } from './patient-service';
import { PatientStatusService } from './patient-status-service';
import type { PatientDeps } from './service-deps';

export interface PatientServices {
  deps: PatientDeps;
  patients: PatientService;
  search: PatientSearchService;
  duplicates: DuplicateDetectionService;
  status: PatientStatusService;
  history: PatientHistoryService;
  allergies: AllergyService;
  conditions: ConditionService;
  consents: ConsentService;
  masking: PatientMaskingService;
}

/** Composition of repositories and services for one module instance (no globals). */
export function CreatePatientServices(ctx: ModuleContext): PatientServices {
  const deps: PatientDeps = {
    ctx,
    patients: new PatientRepository(ctx.crypto.cipher, ctx.crypto.blindIndex),
    allergies: new AllergyRepository(ctx.crypto.cipher),
    conditions: new ConditionRepository(ctx.crypto.cipher),
    consents: new ConsentRepository(),
    history: new HistoryRepository(ctx.crypto.cipher),
    futureAppointments: { Check: () => false },
  };
  const masking = new PatientMaskingService();
  const presenter = new PatientPresenter(deps, masking);
  const duplicates = new DuplicateDetectionService(deps, presenter);
  return {
    deps,
    masking,
    duplicates,
    patients: new PatientService(deps, presenter, duplicates),
    search: new PatientSearchService(deps, presenter),
    status: new PatientStatusService(deps, presenter),
    history: new PatientHistoryService(deps),
    allergies: new AllergyService(deps),
    conditions: new ConditionService(deps),
    consents: new ConsentService(deps),
  };
}
