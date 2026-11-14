import { PasswordHistoryRepository } from '../../../src/modules/auth/repository/password-history-repository';
import { SyncRolesAndPermissions } from '../../../src/modules/auth/repository/role-repository';
import { StaffProfileRepository } from '../../../src/modules/auth/repository/staff-profile-repository';
import { UserRepository } from '../../../src/modules/auth/repository/user-repository';
import { DEMO_USERS, type DemoUser } from '../../../src/modules/auth/data/demo-accounts';
import type { SeedContext, SeedStep } from '../seed-types';

async function SeedUser(
  ctx: SeedContext,
  user: DemoUser,
  repositories: { users: UserRepository; staff: StaffProfileRepository; history: PasswordHistoryRepository },
): Promise<void> {
  if (repositories.users.FindByUsername(user.username)) return;
  const hash = await ctx.passwordHasher.Hash(user.password);
  const now = ctx.clock.NowIso();
  const id = ctx.ids.NewId();
  ctx.db.transaction(() => {
    repositories.users.Insert({
      id,
      username: user.username,
      displayName: user.displayName,
      roleId: user.roleId,
      passwordHash: hash,
      mustChangePassword: ctx.config.forcePasswordChangeOnFirstLogin ? 1 : 0,
      createdBy: null,
      now,
    });
    repositories.staff.Insert(
      ctx.ids.NewId(),
      id,
      {
        isDoctor: user.isDoctor,
        specialty: user.specialty,
        licenseNumber: user.licenseNumber,
        calendarColor: user.calendarColor,
      },
      now,
    );
    repositories.history.Add(ctx.ids.NewId(), id, hash, now);
  })();
}

/** AUT seed: roles, ALL permissions and the role mapping (security-design 4.1), then demo users with staff profiles. */
export const autSeedStep: SeedStep = {
  name: 'aut-seed',
  order: 10,
  async Run(ctx) {
    SyncRolesAndPermissions(ctx.db);
    const repositories = {
      users: new UserRepository(ctx.db),
      staff: new StaffProfileRepository(ctx.db),
      history: new PasswordHistoryRepository(ctx.db),
    };
    for (const user of DEMO_USERS) await SeedUser(ctx, user, repositories);
    ctx.logger.Info('AUT seed complete', { demoUsers: DEMO_USERS.length });
  },
};
