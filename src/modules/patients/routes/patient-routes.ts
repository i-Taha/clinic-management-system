import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { PatientServices } from '../service/patient-services';
import type { ListQuery } from '../types/patient-types';
import {
  CreatePatientSchema,
  DuplicateCheckSchema,
  IdParamSchema,
  ListQuerySchema,
  UpdatePatientSchema,
  type CreatePatientInput,
  type DuplicateCheckInput,
  type UpdatePatientInput,
} from '../validation/patient-schemas';
import { ToViewer } from './viewer';

interface IdParams {
  id: string;
}

/** Patient endpoints (api-specification section M2). Every route declares its permission (G-13). */
export function RegisterPatientRoutes(router: Router, ctx: ModuleContext, services: PatientServices): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get('/patients', Authorize('patients.read'), Validate({ query: ListQuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, ListQuery>(req);
    const page = services.search.Search(query, ToViewer(req));
    SendOk(res, page.items, { page: page.page, pageSize: page.pageSize, total: page.total, hasMore: page.hasMore });
  });

  router.post(
    '/patients/duplicate-check',
    Authorize('patients.create'),
    Validate({ body: DuplicateCheckSchema }),
    (req, res) => {
      const { body } = GetValidated<DuplicateCheckInput>(req);
      SendOk(res, services.duplicates.Check(body, ToViewer(req)));
    },
  );

  router.post(
    '/patients',
    Authorize('patients.create'),
    Validate({ body: CreatePatientSchema }),
    (req, res) => {
      const { body } = GetValidated<CreatePatientInput>(req);
      SendOk(res, services.patients.RegisterPatient(body, ToViewer(req)), {}, 201);
    },
  );

  router.get('/patients/:id', Authorize('patients.read'), Validate({ params: IdParamSchema }), (req, res) => {
    const { params } = GetValidated<unknown, unknown, IdParams>(req);
    SendOk(res, services.patients.GetPatient(params.id, ToViewer(req)));
  });

  router.patch(
    '/patients/:id',
    Authorize('patients.update'),
    Validate({ params: IdParamSchema, body: UpdatePatientSchema }),
    (req, res) => {
      const { params, body } = GetValidated<UpdatePatientInput, unknown, IdParams>(req);
      SendOk(res, services.patients.UpdatePatient(params.id, body, ToViewer(req)));
    },
  );
}
