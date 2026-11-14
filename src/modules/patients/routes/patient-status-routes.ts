import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { PatientServices } from '../service/patient-services';
import { IdParamSchema, OptionalReasonSchema, StatusChangeSchema } from '../validation/patient-schemas';
import { ToViewer } from './viewer';

interface IdParams {
  id: string;
}

/** Deactivate / reactivate (Admin only, G-07: there is deliberately NO delete route) and change history. */
export function RegisterPatientStatusRoutes(
  router: Router,
  ctx: ModuleContext,
  services: PatientServices,
): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.post(
    '/patients/:id/deactivate',
    Authorize('patients.deactivate'),
    Validate({ params: IdParamSchema, body: StatusChangeSchema }),
    (req, res) => {
      const { params, body } = GetValidated<{ reason: string }, unknown, IdParams>(req);
      SendOk(res, services.status.Deactivate(params.id, body.reason, ToViewer(req)));
    },
  );

  router.post(
    '/patients/:id/reactivate',
    Authorize('patients.deactivate'),
    Validate({ params: IdParamSchema, body: OptionalReasonSchema }),
    (req, res) => {
      const { params, body } = GetValidated<{ reason?: string }, unknown, IdParams>(req);
      SendOk(res, services.status.Reactivate(params.id, body.reason, ToViewer(req)));
    },
  );

  router.get(
    '/patients/:id/history',
    Authorize('patients.read_full'),
    Validate({ params: IdParamSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      SendOk(res, services.history.ListHistory(params.id, ToViewer(req)));
    },
  );
}
