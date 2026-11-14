import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import {
  AddDiagnosisSchema,
  DiagnosisParamsSchema,
  IdParamsSchema,
  Icd10QuerySchema,
  VitalsSchema,
  type AddDiagnosisInput,
  type VitalsBody,
} from '../validation/visit-schemas';
import { ActorFrom, ParamOf, type RouteDeps } from './route-support';

/** Vitals and diagnosis routes (US-VIS-001, US-VIS-002). */
export function RegisterClinicalRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.post('/visits/:id/vitals', Authorize('vitals.write'), Validate({ params: IdParamsSchema, body: VitalsSchema }), (req, res) => {
    const { body } = GetValidated<VitalsBody>(req);
    SendOk(res, services.vitals.RecordVitals(ActorFrom(req), ParamOf(req, 'id'), body), {}, 201);
  });

  router.get('/icd10', Authorize('diagnoses.write'), Validate({ query: Icd10QuerySchema }), (req, res) => {
    const { query } = GetValidated<unknown, { q: string }>(req);
    SendOk(res, services.diagnoses.SearchIcd10(query.q));
  });

  router.get('/visits/:id/diagnoses', Authorize('visits.read'), Validate({ params: IdParamsSchema }), (req, res) => {
    SendOk(res, services.diagnoses.ListForVisit(ActorFrom(req), ParamOf(req, 'id')));
  });

  router.post('/visits/:id/diagnoses', Authorize('diagnoses.write'), Validate({ params: IdParamsSchema, body: AddDiagnosisSchema }), (req, res) => {
    const { body } = GetValidated<AddDiagnosisInput>(req);
    SendOk(res, services.diagnoses.AddDiagnosis(ActorFrom(req), ParamOf(req, 'id'), body), {}, 201);
  });

  router.post('/visits/:id/diagnoses/:did/primary', Authorize('diagnoses.write'), Validate({ params: DiagnosisParamsSchema }), (req, res) => {
    SendOk(res, services.diagnoses.SetPrimary(ActorFrom(req), ParamOf(req, 'id'), ParamOf(req, 'did')));
  });

  router.delete('/visits/:id/diagnoses/:did', Authorize('diagnoses.write'), Validate({ params: DiagnosisParamsSchema }), (req, res) => {
    services.diagnoses.RemoveDiagnosis(ActorFrom(req), ParamOf(req, 'id'), ParamOf(req, 'did'));
    SendOk(res, {});
  });
}
