import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { PatientServices } from '../service/patient-services';
import { AddConsentSchema, PatientSubIdSchema, type AddConsentInput } from '../validation/clinical-schemas';
import { IdParamSchema } from '../validation/patient-schemas';
import { ToViewer } from './viewer';

interface IdParams {
  id: string;
}
interface SubIdParams extends IdParams {
  subId: string;
}

/** Consent / privacy-notice acknowledgment endpoints (US-PAT-007). All need consents.manage (Receptionist). */
export function RegisterConsentRoutes(router: Router, ctx: ModuleContext, services: PatientServices): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  // Added to the spec: the clinic-supplied notice text/version (settings placeholder) for the UI to display.
  router.get('/patients/privacy-notice', Authorize('consents.manage'), (_req, res) => {
    SendOk(res, services.consents.GetPrivacyNotice());
  });

  router.get(
    '/patients/:id/consents',
    Authorize('consents.manage'),
    Validate({ params: IdParamSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      SendOk(res, services.consents.ListConsents(params.id, ToViewer(req)));
    },
  );

  router.post(
    '/patients/:id/consents',
    Authorize('consents.manage'),
    Validate({ params: IdParamSchema, body: AddConsentSchema }),
    (req, res) => {
      const { params, body } = GetValidated<AddConsentInput, unknown, IdParams>(req);
      SendOk(res, services.consents.AddConsent(params.id, body, ToViewer(req)), {}, 201);
    },
  );

  router.post(
    '/patients/:id/consents/:subId/revoke',
    Authorize('consents.manage'),
    Validate({ params: PatientSubIdSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, SubIdParams>(req);
      SendOk(res, services.consents.RevokeConsent(params.id, params.subId, ToViewer(req)));
    },
  );
}
