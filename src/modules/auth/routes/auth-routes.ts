import type { Request, Router } from 'express';
import {
  BuildClearSessionCookie,
  BuildSessionCookie,
  GetValidated,
  LoginRateLimiter,
  ParseCookies,
  SESSION_COOKIE_NAME,
} from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { AuthServices } from '../service/auth-services';
import { DeriveCsrfToken } from '../service/session-service';
import type { RequestMeta } from '../types/auth-types';
import { changePasswordBodySchema, emptyBodySchema, loginBodySchema } from '../validation/auth-schemas';

export function GetRequestMeta(req: Request): RequestMeta {
  const agent = req.headers['user-agent'];
  return { sourceIp: req.sourceIp ?? null, userAgent: typeof agent === 'string' ? agent : null };
}

interface LoginBody {
  username: string;
  password: string;
}

interface ChangePasswordBody {
  currentPassword: string;
  newPassword: string;
}

/** Session endpoints: login (public, rate-limited), logout, me, csrf, change-password. */
export function RegisterAuthRoutes(router: Router, ctx: ModuleContext, services: AuthServices): void {
  const { http } = ctx;

  router.post(
    '/auth/login',
    LoginRateLimiter(ctx.config.rateLimitEnabled),
    http.Validate({ body: loginBodySchema }),
    async (req, res) => {
      const { body } = GetValidated<LoginBody>(req);
      const result = await services.auth.Login(body.username, body.password, GetRequestMeta(req));
      if (req.session) services.sessions.Revoke(req.session.sessionId, 'logout');
      res.setHeader('Set-Cookie', BuildSessionCookie(result.token));
      http.SendOk(res, { user: result.user, csrfToken: result.csrfToken });
    },
  );

  router.post('/auth/logout', http.RequireSession(), http.Validate({ body: emptyBodySchema }), (req, res) => {
    if (req.session) services.auth.Logout(req.session, GetRequestMeta(req));
    res.setHeader('Set-Cookie', BuildClearSessionCookie());
    http.SendOk(res, {});
  });

  router.get('/auth/me', http.RequireSession(), (req, res) => {
    if (!req.session) return;
    http.SendOk(res, services.auth.GetCurrentUser(req.session));
  });

  router.get('/auth/csrf', http.RequireSession(), (req, res) => {
    const token = ParseCookies(req.headers.cookie)[SESSION_COOKIE_NAME] ?? '';
    http.SendOk(res, { csrfToken: DeriveCsrfToken(token) });
  });

  router.post(
    '/auth/change-password',
    http.Authorize('auth.changeOwnPassword'),
    http.Validate({ body: changePasswordBodySchema }),
    async (req, res) => {
      if (!req.session) return;
      const { body } = GetValidated<ChangePasswordBody>(req);
      await services.passwords.ChangePassword(
        req.session,
        body.currentPassword,
        body.newPassword,
        GetRequestMeta(req),
      );
      http.SendOk(res, {});
    },
  );
}
