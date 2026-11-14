import type {
  ClinicModule,
  ModuleContext,
  ModuleManifest,
  ModuleSubscription,
} from '../../shared/module-api';
import manifestJson from './module.manifest.json';
import { CreateUserDeactivatedSubscription } from './events/user-deactivated-handler';
import { RegisterAuthRoutes } from './routes/auth-routes';
import { RegisterReportQueries } from './reports/report-queries';
import { RegisterBreakGlassRoutes } from './routes/break-glass-routes';
import { RegisterUserRoutes } from './routes/user-routes';
import { CreateAuthPublicApi, type AuthPublicApi, type BreakGlassChecker } from './service/auth-public-api';
import { BuildAuthServices } from './service/auth-services';
import type { DoctorDto, StaffProfileRecord } from './types/auth-types';
import type { SessionContext } from '../../shared/contracts';

export const manifest = manifestJson as ModuleManifest;
export type { AuthPublicApi, BreakGlassChecker, DoctorDto, StaffProfileRecord };

const REAP_INTERVAL_MS = 5 * 60_000;
let publicApi: AuthPublicApi | null = null;

function Api(): AuthPublicApi {
  if (!publicApi) throw new Error('AUT module is not initialised');
  return publicApi;
}

/** Session lookup by raw cookie token (null when missing, expired or revoked). */
export function GetCurrentUser(sessionToken: string): SessionContext | null {
  return Api().GetCurrentUser(sessionToken);
}

/** Active doctors for scheduling (`id` is the staff profile id). */
export function ListDoctors(): DoctorDto[] {
  return Api().ListDoctors();
}

export function GetStaffProfile(staffId: string): StaffProfileRecord | null {
  return Api().GetStaffProfile(staffId);
}

export function HasPermission(userId: string, permission: string): boolean {
  return Api().HasPermission(userId, permission);
}

/** Returns the break-glass checker clinical modules use to honour time-boxed grants (always false while disabled). */
export function RegisterBreakGlassChecker(): BreakGlassChecker {
  return Api().RegisterBreakGlassChecker();
}

/** Authentication & Users (AUT): login/logout, RBAC, session resolver port, users, password policy, break-glass. */
export function CreateModule(ctx: ModuleContext): ClinicModule {
  const services = BuildAuthServices(ctx);
  const router = ctx.http.CreateRouter();
  RegisterAuthRoutes(router, ctx, services);
  RegisterUserRoutes(router, ctx, services);
  RegisterBreakGlassRoutes(router, ctx, services);
  publicApi = CreateAuthPublicApi(services);
  if (ctx.config.nodeEnv !== 'test') {
    void services.demoAccounts.Run().catch((error: unknown) => {
      ctx.logger.Warn('demo account check failed', { error: error instanceof Error ? error.name : 'unknown' });
    });
  }
  RegisterReportQueries(ctx);

  const reaper =
    ctx.config.nodeEnv === 'test'
      ? null
      : setInterval(() => {
          try {
            services.sessions.ReapExpired();
          } catch (error) {
            ctx.logger.Error('session reaper failed', {
              error: error instanceof Error ? error.message : 'unknown',
            });
          }
        }, REAP_INTERVAL_MS);
  reaper?.unref();

  const subscriptions: ModuleSubscription[] = [
    CreateUserDeactivatedSubscription(services.sessions) as unknown as ModuleSubscription,
  ];

  return {
    code: 'AUT',
    manifest,
    router,
    provides: { session: { ResolveSession: (token, ip) => services.sessions.ResolveSession(token, ip) } },
    subscriptions,
    Shutdown: () => {
      if (reaper) clearInterval(reaper);
    },
  };
}
