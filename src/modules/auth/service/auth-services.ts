import type { ModuleContext } from '../../../shared/module-api';
import { BreakGlassRepository } from '../repository/break-glass-repository';
import { PasswordHistoryRepository } from '../repository/password-history-repository';
import { RoleRepository } from '../repository/role-repository';
import { SessionRepository } from '../repository/session-repository';
import { StaffProfileRepository } from '../repository/staff-profile-repository';
import { UserRepository } from '../repository/user-repository';
import type { AuthDeps } from '../types/auth-types';
import { AuthService } from './auth-service';
import { DemoAccountCheck } from './demo-account-check';
import { BreakGlassService } from './break-glass-service';
import { LoadCommonPasswords } from './common-passwords';
import { PasswordPolicyService } from './password-policy-service';
import { PasswordService } from './password-service';
import { PermissionService } from './permission-service';
import { SessionService } from './session-service';
import { UserService } from './user-service';

export interface AuthServices {
  deps: AuthDeps;
  auth: AuthService;
  demoAccounts: DemoAccountCheck;
  passwords: PasswordService;
  users: UserService;
  sessions: SessionService;
  permissions: PermissionService;
  breakGlass: BreakGlassService;
  staff: StaffProfileRepository;
  userRepository: UserRepository;
  roles: RoleRepository;
  policy: PasswordPolicyService;
}

export function BuildAuthDeps(ctx: ModuleContext): AuthDeps {
  return {
    config: ctx.config,
    db: ctx.db,
    logger: ctx.logger,
    clock: ctx.clock,
    ids: ctx.ids,
    audit: ctx.ports.audit,
    settings: ctx.ports.settings,
    hasher: ctx.crypto.passwordHasher,
    WithTransaction: (work) => ctx.WithTransaction(work),
    Publish: (name, payload) => ctx.Publish(name, payload),
  };
}

/** Wires repositories and services once per module instance (composition inside the module, no globals). */
export function BuildAuthServices(ctx: ModuleContext): AuthServices {
  const deps = BuildAuthDeps(ctx);
  const userRepository = new UserRepository(ctx.db, ctx.config.demoShowcaseEnabled);
  const sessionRepository = new SessionRepository(ctx.db);
  const roles = new RoleRepository(ctx.db, ctx.config.demoShowcaseEnabled);
  const staff = new StaffProfileRepository(ctx.db, ctx.config.demoShowcaseEnabled);
  const history = new PasswordHistoryRepository(ctx.db);
  const permissions = new PermissionService(roles, ctx.clock);
  const breakGlass = new BreakGlassService(deps, new BreakGlassRepository(ctx.db));
  const sessions = new SessionService(deps, sessionRepository, userRepository, permissions, (userId) =>
    breakGlass.GetActiveGrant(userId),
  );
  const demoAccounts = new DemoAccountCheck(deps, userRepository);
  const policy = new PasswordPolicyService({
    minLength: ctx.config.passwordMinLength,
    blocklist: LoadCommonPasswords(ctx.config.appRoot, ctx.logger),
    hasher: deps.hasher,
    history,
  });
  return {
    deps,
    auth: new AuthService(deps, userRepository, sessions, permissions, demoAccounts),
    demoAccounts,
    passwords: new PasswordService(deps, userRepository, history, policy, sessions),
    users: new UserService(deps, userRepository, roles, staff, history, policy, sessions),
    sessions,
    permissions,
    breakGlass,
    staff,
    userRepository,
    roles,
    policy,
  };
}
