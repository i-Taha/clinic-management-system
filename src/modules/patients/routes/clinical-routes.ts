import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { PatientServices } from '../service/patient-services';
import {
  AddAllergySchema,
  AddConditionSchema,
  PatientSubIdSchema,
  UpdateAllergySchema,
  UpdateConditionSchema,
  type AddAllergyInput,
  type AddConditionInput,
  type UpdateAllergyInput,
  type UpdateConditionInput,
} from '../validation/clinical-schemas';
import { IdParamSchema } from '../validation/patient-schemas';
import { ToViewer } from './viewer';

interface IdParams {
  id: string;
}
interface SubIdParams extends IdParams {
  subId: string;
}

/** Allergy and chronic-condition endpoints (US-PAT-005). Read = allergies.read, write = allergies.manage. */
export function RegisterClinicalRoutes(router: Router, ctx: ModuleContext, services: PatientServices): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get(
    '/patients/:id/allergies',
    Authorize('allergies.read'),
    Validate({ params: IdParamSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      const list = services.allergies.ListAllergies(params.id, ToViewer(req));
      SendOk(res, list.items, { allergyStatus: list.allergyStatus });
    },
  );

  router.post(
    '/patients/:id/allergies',
    Authorize('allergies.manage'),
    Validate({ params: IdParamSchema, body: AddAllergySchema }),
    (req, res) => {
      const { params, body } = GetValidated<AddAllergyInput, unknown, IdParams>(req);
      SendOk(res, services.allergies.AddAllergy(params.id, body, ToViewer(req)), {}, 201);
    },
  );

  router.patch(
    '/patients/:id/allergies/:subId',
    Authorize('allergies.manage'),
    Validate({ params: PatientSubIdSchema, body: UpdateAllergySchema }),
    (req, res) => {
      const { params, body } = GetValidated<UpdateAllergyInput, unknown, SubIdParams>(req);
      SendOk(res, services.allergies.UpdateAllergy(params.id, params.subId, body, ToViewer(req)));
    },
  );

  router.get(
    '/patients/:id/conditions',
    Authorize('allergies.read'),
    Validate({ params: IdParamSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      SendOk(res, services.conditions.ListConditions(params.id, ToViewer(req)));
    },
  );

  router.post(
    '/patients/:id/conditions',
    Authorize('allergies.manage'),
    Validate({ params: IdParamSchema, body: AddConditionSchema }),
    (req, res) => {
      const { params, body } = GetValidated<AddConditionInput, unknown, IdParams>(req);
      SendOk(res, services.conditions.AddCondition(params.id, body, ToViewer(req)), {}, 201);
    },
  );

  router.patch(
    '/patients/:id/conditions/:subId',
    Authorize('allergies.manage'),
    Validate({ params: PatientSubIdSchema, body: UpdateConditionSchema }),
    (req, res) => {
      const { params, body } = GetValidated<UpdateConditionInput, unknown, SubIdParams>(req);
      SendOk(res, services.conditions.UpdateCondition(params.id, params.subId, body, ToViewer(req)));
    },
  );
}
