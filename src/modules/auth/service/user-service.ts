import type { SessionContext } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import { AppError, ErrorCode } from '../../../shared/http';
import { IsShowcaseRole } from '../data/permission-matrix';
import type { PasswordHistoryRepository } from '../repository/password-history-repository';
import type { RoleRepository } from '../repository/role-repository';
import type { StaffProfileInput, StaffProfileRepository } from '../repository/staff-profile-repository';
import type { UserRepository } from '../repository/user-repository';
import type { AuthDeps, RequestMeta, UserDto, UserRecord } from '../types/auth-types';
import type { PasswordPolicyService } from './password-policy-service';
import type { SessionService } from './session-service';
import { ToUserDto } from './user-mapper';

export interface CreateUserInput {
  username: string;
  displayName: string;
  roleId: string;
  initialPassword: string;
  isDoctor?: boolean;
  specialty?: string | null;
  licenseNumber?: string | null;
  calendarColor?: string | null;
}

export interface UpdateUserInput {
  displayName?: string;
  roleId?: string;
  isDoctor?: boolean;
  specialty?: string | null;
  licenseNumber?: string | null;
  calendarColor?: string | null;
}

export interface UserListQuery {
  q?: string;
  role?: string;
  active?: boolean;
  page: number;
  pageSize: number;
}

/** Keeps the stored value unless the request supplied one (null clears it). */
function Pick(supplied: string | null | undefined, stored: string | null | undefined): string | null {
  return supplied === undefined ? (stored ?? null) : supplied;
}

function IsUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'SQLITE_CONSTRAINT_UNIQUE';
}

/** User administration (US-AUT-003): CRUD without hard delete, deactivate/reactivate, admin reset, staff profiles. */
export class UserService {
  constructor(
    private readonly deps: AuthDeps,
    private readonly users: UserRepository,
    private readonly roles: RoleRepository,
    private readonly staff: StaffProfileRepository,
    private readonly history: PasswordHistoryRepository,
    private readonly policy: PasswordPolicyService,
    private readonly sessions: SessionService,
  ) {}

  List(query: UserListQuery): { items: UserDto[]; total: number } {
    const { rows, total } = this.users.Search({
      q: query.q && query.q !== '' ? query.q : null,
      roleId: query.role && query.role !== '' ? query.role : null,
      active: query.active === undefined ? null : query.active ? 1 : 0,
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
    });
    const now = this.deps.clock.NowIso();
    return { items: rows.map((row) => ToUserDto(row, now)), total };
  }

  Get(id: string): UserDto {
    return ToUserDto(this.Require(id), this.deps.clock.NowIso());
  }

  async Create(actor: SessionContext, input: CreateUserInput, meta: RequestMeta): Promise<UserDto> {
    if (!this.roles.Exists(input.roleId))
      throw AppError.Validation('Validation failed', { roleId: ['Unknown role'] });
    if (this.users.FindByUsername(input.username)) throw this.DuplicateUsername();
    const staffInput = this.ResolveStaff(input.roleId, input, null);
    const problems = await this.policy.Check(input.initialPassword, {
      username: input.username,
      userId: null,
    });
    if (problems.length > 0) throw this.PolicyError('initialPassword', problems);

    const hash = await this.deps.hasher.Hash(input.initialPassword);
    const id = this.deps.ids.NewId();
    const now = this.deps.clock.NowIso();
    try {
      this.deps.WithTransaction((db) => {
        this.users.Insert({
          id,
          username: input.username,
          displayName: input.displayName,
          roleId: input.roleId,
          passwordHash: hash,
          // F-04: an account created by an Admin always requires a password change at first login.
          mustChangePassword: 1,
          createdBy: actor.userId,
          now,
        });
        this.staff.Insert(this.deps.ids.NewId(), id, staffInput, now);
        this.history.Add(this.deps.ids.NewId(), id, hash, now);
        this.AuditUser(actor, meta, db, 'user.created', id, `role ${input.roleId}`);
      });
    } catch (error) {
      if (IsUniqueViolation(error)) throw this.DuplicateUsername();
      throw error;
    }
    return this.Get(id);
  }

  Update(actor: SessionContext, id: string, input: UpdateUserInput, meta: RequestMeta): UserDto {
    const user = this.Require(id);
    const roleId = input.roleId ?? user.roleId;
    if (!this.roles.Exists(roleId))
      throw AppError.Validation('Validation failed', { roleId: ['Unknown role'] });
    const roleChanged = roleId !== user.roleId;
    if (roleChanged) this.AssertNotLastAdmin(user, 'change the role of');
    const staffInput = this.ResolveStaff(roleId, input, user);
    const now = this.deps.clock.NowIso();
    this.deps.WithTransaction((db) => {
      this.users.UpdateProfile(id, input.displayName ?? user.displayName, roleId, now);
      if (user.staffId) this.staff.Update(id, staffInput, now);
      else this.staff.Insert(this.deps.ids.NewId(), id, staffInput, now);
      if (roleChanged) this.sessions.RevokeAllForUser(id, 'admin_revoke');
      this.AuditUser(actor, meta, db, 'user.updated', id, `fields ${Object.keys(input).sort().join(',')}`);
    });
    return this.Get(id);
  }

  Deactivate(actor: SessionContext, id: string, meta: RequestMeta): UserDto {
    const user = this.Require(id);
    if (user.isActive !== 1) throw AppError.Conflict(ErrorCode.INVALID_STATE, 'User is already deactivated');
    this.AssertNotLastAdmin(user, 'deactivate');
    this.deps.WithTransaction((db) => {
      this.users.SetActive(id, false, this.deps.clock.NowIso());
      this.sessions.RevokeAllForUser(id, 'deactivated');
      this.AuditUser(actor, meta, db, 'user.deactivated', id, 'sessions revoked');
    });
    this.deps.Publish('UserDeactivated', { userId: id });
    return this.Get(id);
  }

  Activate(actor: SessionContext, id: string, meta: RequestMeta): UserDto {
    const user = this.Require(id);
    if (user.isActive === 1) throw AppError.Conflict(ErrorCode.INVALID_STATE, 'User is already active');
    this.deps.WithTransaction((db) => {
      this.users.SetActive(id, true, this.deps.clock.NowIso());
      this.AuditUser(actor, meta, db, 'user.reactivated', id, null);
    });
    return this.Get(id);
  }

  /** Without `newPassword` a random temporary password is generated and returned once (AC-AUT-003-4). */
  async ResetPassword(
    actor: SessionContext,
    id: string,
    newPassword: string | undefined,
    meta: RequestMeta,
  ): Promise<{ temporaryPassword?: string }> {
    const user = this.Require(id);
    const generated = newPassword === undefined;
    const password = newPassword ?? this.policy.GenerateTemporary();
    if (!generated) {
      const problems = await this.policy.Check(password, {
        username: user.username,
        userId: user.id,
        currentHash: user.passwordHash,
      });
      if (problems.length > 0) throw this.PolicyError('newPassword', problems);
    }
    const hash = await this.deps.hasher.Hash(password);
    const now = this.deps.clock.NowIso();
    this.deps.WithTransaction((db) => {
      this.users.SetPassword(id, hash, true, now);
      this.history.Add(this.deps.ids.NewId(), id, hash, now);
      this.history.Trim(id, 10);
      this.sessions.RevokeAllForUser(id, 'admin_revoke');
      this.AuditUser(
        actor,
        meta,
        db,
        'user.password_reset',
        id,
        'password reset; change forced at next login',
      );
    });
    return generated ? { temporaryPassword: password } : {};
  }

  private Require(id: string): UserRecord {
    const user = this.users.FindById(id);
    if (!user) throw AppError.NotFound('User not found');
    // While the demo showcase flag is off the hidden demo user behaves as if it did not exist (same rule as the lists).
    if (IsShowcaseRole(user.roleId) && !this.deps.config.demoShowcaseEnabled) throw AppError.NotFound('User not found');
    return user;
  }

  /** BR-AUT-09: the last active Admin can be neither deactivated nor moved to another role. */
  private AssertNotLastAdmin(user: UserRecord, verb: string): void {
    if (user.roleId === 'admin' && user.isActive === 1 && this.users.CountActiveAdmins() <= 1) {
      throw AppError.BusinessRule(
        'BR-AUT-09',
        `The last active Admin cannot be modified: cannot ${verb} this user.`,
      );
    }
  }

  private ResolveStaff(
    roleId: string,
    input: UpdateUserInput,
    existing: UserRecord | null,
  ): StaffProfileInput {
    // The demo-only showcase role may carry a doctor profile (so a presenter can run clinical flows).
    const mayBeDoctor = roleId === 'doctor' || IsShowcaseRole(roleId);
    const wasDoctor = existing?.isDoctor === 1 && mayBeDoctor;
    const isDoctor = input.isDoctor ?? (existing ? wasDoctor : roleId === 'doctor');
    if (isDoctor && !mayBeDoctor) {
      throw AppError.Validation('Validation failed', {
        isDoctor: ['Only users with the Doctor role can be doctors'],
      });
    }
    return {
      isDoctor,
      specialty: Pick(input.specialty, existing?.specialty),
      licenseNumber: Pick(input.licenseNumber, existing?.licenseNumber),
      calendarColor: Pick(input.calendarColor, existing?.calendarColor),
    };
  }

  private PolicyError(field: string, problems: string[]): AppError {
    return new AppError(400, ErrorCode.PASSWORD_POLICY, problems[0] ?? 'Password policy violation', {
      [field]: problems,
    });
  }

  private DuplicateUsername(): AppError {
    return AppError.Conflict(ErrorCode.CONFLICT, 'This username is already in use.', {
      fieldErrors: { username: ['This username is already in use.'] },
    });
  }

  private AuditUser(
    actor: SessionContext,
    meta: RequestMeta,
    db: Db,
    action: string,
    targetId: string,
    summary: string | null,
  ): void {
    this.deps.audit.Record(
      {
        action,
        outcome: 'success',
        entityType: 'user',
        entityId: targetId,
        summary,
        userId: actor.userId,
        username: actor.username,
        roleId: actor.roleId,
        sourceIp: meta.sourceIp,
      },
      db,
    );
  }
}
