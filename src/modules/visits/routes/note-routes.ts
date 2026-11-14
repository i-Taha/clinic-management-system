import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import {
  AddendumSchema,
  CreateNoteSchema,
  IdParamsSchema,
  UpdateNoteSchema,
  type AddendumInput,
  type CreateNoteInput,
  type UpdateNoteInput,
} from '../validation/visit-schemas';
import { ActorFrom, ParamOf, type RouteDeps } from './route-support';

/** Clinical note routes (US-VIS-003, US-VIS-004, US-VIS-005). */
export function RegisterNoteRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.post('/visits/:id/notes', Authorize('notes.write'), Validate({ params: IdParamsSchema, body: CreateNoteSchema }), (req, res) => {
    const { body } = GetValidated<CreateNoteInput>(req);
    SendOk(res, services.notes.CreateDraft(ActorFrom(req), ParamOf(req, 'id'), body), {}, 201);
  });

  router.patch('/notes/:id', Authorize('notes.write'), Validate({ params: IdParamsSchema, body: UpdateNoteSchema }), (req, res) => {
    const { body } = GetValidated<UpdateNoteInput>(req);
    SendOk(res, services.notes.SaveDraft(ActorFrom(req), ParamOf(req, 'id'), body));
  });

  router.post('/notes/:id/sign', Authorize('notes.sign'), Validate({ params: IdParamsSchema }), (req, res) => {
    SendOk(res, services.notes.SignNote(ActorFrom(req), ParamOf(req, 'id')));
  });

  router.get('/notes/:id/addenda', Authorize('visits.read'), Validate({ params: IdParamsSchema }), (req, res) => {
    SendOk(res, services.notes.ListAddenda(ActorFrom(req), ParamOf(req, 'id')));
  });

  router.post('/notes/:id/addenda', Authorize('notes.addendum'), Validate({ params: IdParamsSchema, body: AddendumSchema }), (req, res) => {
    const { body } = GetValidated<AddendumInput>(req);
    SendOk(res, services.notes.AddAddendum(ActorFrom(req), ParamOf(req, 'id'), body), {}, 201);
  });
}
