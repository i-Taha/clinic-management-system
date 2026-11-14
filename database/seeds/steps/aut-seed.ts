import { PasswordHistoryRepository } from '../../../src/modules/auth/repository/password-history-repository';
import { SyncRolesAndPermissions } from '../../../src/modules/auth/repository/role-repository';
import { StaffProfileRepository } from '../../../src/modules/auth/repository/staff-profile-repository';
import { UserRepository } from '../../../src/modules/auth/repository/user-repository';
import type { SeedContext, SeedStep } from '../seed-types';

interface DemoUser {
  username: string;
  displayName: string;
  roleId: string;
  /** LOCAL DEMO ONLY: documented in docs/credentials.md (12+ characters, G-17). */
  password: string;
  isDoctor: boolean;
  specialty: string | null;
  licenseNumber: string | null;
  calendarColor: string | null;
}

/**
 * Demo accounts (fictional people, docs/credentials.md and testing/automation/testdata/data.json).
 * doctor2 and doctor3 are extra synthetic doctors for scheduling; their demo passwords follow the same pattern.
 * Licence numbers are obvious placeholders, not real identifiers.
 */
const DEMO_USERS: readonly DemoUser[] = [
  {
    username: 'admin',
    displayName: 'System Administrator',
    roleId: 'admin',
    password: 'Admin@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
  {
    username: 'doctor1',
    displayName: 'Dr. Alice Morgan',
    roleId: 'doctor',
    password: 'Doctor@123456',
    isDoctor: true,
    specialty: 'General Practice',
    licenseNumber: 'DEMO-LIC-0001',
    calendarColor: '#2f6fed',
  },
  {
    username: 'doctor2',
    displayName: 'Dr. Samuel Lee',
    roleId: 'doctor',
    password: 'Doctor2@123456',
    isDoctor: true,
    specialty: 'General Practice',
    licenseNumber: 'DEMO-LIC-0002',
    calendarColor: '#1f8a5b',
  },
  {
    username: 'doctor3',
    displayName: 'Dr. Priyanka Rao',
    roleId: 'doctor',
    password: 'Doctor3@123456',
    isDoctor: true,
    specialty: 'General Practice',
    licenseNumber: 'DEMO-LIC-0003',
    calendarColor: '#b45f06',
  },
  {
    username: 'nurse1',
    displayName: 'Nora Bennett',
    roleId: 'nurse',
    password: 'Nurse@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
  {
    username: 'reception1',
    displayName: 'Rita Alvarez',
    roleId: 'receptionist',
    password: 'Reception@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
  {
    username: 'billing1',
    displayName: 'Brian Cole',
    roleId: 'billing_clerk',
    password: 'Billing@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
  {
    username: 'pharmacist1',
    displayName: 'Priya Nair',
    roleId: 'pharmacist',
    password: 'Pharmacy@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
];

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
