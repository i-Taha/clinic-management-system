import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { AuthServices } from '../service/auth-services';
import type { CreateUserInput, UpdateUserInput, UserListQuery } from '../service/user-service';
import { ToDoctorDto } from '../service/user-mapper';
import {
  createUserBodySchema,
  emptyBodySchema,
  idParamsSchema,
  listUsersQuerySchema,
  resetPasswordBodySchema,
  updateUserBodySchema,
} from '../validation/auth-schemas';
import { GetRequestMeta } from './auth-routes';

interface IdParams {
  id: string;
}

/** User administration, roles and doctors list. */
export function RegisterUserRoutes(router: Router, ctx: ModuleContext, services: AuthServices): void {
  const { http } = ctx;
  const { users } = services;

  router.get(
    '/users',
    http.Authorize('users.read'),
    http.Validate({ query: listUsersQuerySchema }),
    (req, res) => {
      const { query } = GetValidated<unknown, UserListQuery>(req);
      const result = users.List(query);
      http.SendOk(res, result.items, { page: query.page, pageSize: query.pageSize, total: result.total });
    },
  );

  router.post(
    '/users',
    http.Authorize('users.manage'),
    http.Validate({ body: createUserBodySchema }),
    async (req, res) => {
      if (!req.session) return;
      const { body } = GetValidated<CreateUserInput>(req);
      http.SendOk(res, await users.Create(req.session, body, GetRequestMeta(req)), {}, 201);
    },
  );

  router.get(
    '/users/:id',
    http.Authorize('users.read'),
    http.Validate({ params: idParamsSchema }),
    (req, res) => {
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      http.SendOk(res, users.Get(params.id));
    },
  );

  router.patch(
    '/users/:id',
    http.Authorize('users.manage'),
    http.Validate({ params: idParamsSchema, body: updateUserBodySchema }),
    (req, res) => {
      if (!req.session) return;
      const { params, body } = GetValidated<UpdateUserInput, unknown, IdParams>(req);
      http.SendOk(res, users.Update(req.session, params.id, body, GetRequestMeta(req)));
    },
  );

  RegisterUserLifecycleRoutes(router, ctx, services);

  router.get('/roles', http.Authorize('users.read'), (_req, res) => {
    http.SendOk(res, services.roles.ListWithPermissions());
  });

  router.get('/doctors', http.Authorize('appointments.read'), (_req, res) => {
    http.SendOk(res, services.staff.ListDoctors().map(ToDoctorDto));
  });
}

/** Activate, deactivate and password reset. */
function RegisterUserLifecycleRoutes(router: Router, ctx: ModuleContext, services: AuthServices): void {
  const { http } = ctx;
  const { users } = services;

  router.post(
    '/users/:id/activate',
    http.Authorize('users.manage'),
    http.Validate({ params: idParamsSchema, body: emptyBodySchema }),
    (req, res) => {
      if (!req.session) return;
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      http.SendOk(res, users.Activate(req.session, params.id, GetRequestMeta(req)));
    },
  );

  router.post(
    '/users/:id/deactivate',
    http.Authorize('users.manage'),
    http.Validate({ params: idParamsSchema, body: emptyBodySchema }),
    (req, res) => {
      if (!req.session) return;
      const { params } = GetValidated<unknown, unknown, IdParams>(req);
      http.SendOk(res, users.Deactivate(req.session, params.id, GetRequestMeta(req)));
    },
  );

  router.post(
    '/users/:id/reset-password',
    http.Authorize('users.manage'),
    http.Validate({ params: idParamsSchema, body: resetPasswordBodySchema }),
    async (req, res) => {
      if (!req.session) return;
      const { params, body } = GetValidated<{ newPassword?: string }, unknown, IdParams>(req);
      http.SendOk(
        res,
        await users.ResetPassword(req.session, params.id, body.newPassword, GetRequestMeta(req)),
      );
    },
  );
}
