import { DEMO_USERS } from '../data/demo-accounts';
import { IsShowcaseRole } from '../data/permission-matrix';
import type { UserRepository } from '../repository/user-repository';
import type { AuthDeps } from '../types/auth-types';

/**
 * F-16: finds seeded demo accounts that still use their documented default password (credentials.md), logs a
 * warning at startup and offers a notice text for Admin screens. Never logs or returns passwords.
 * The default password is verified against the stored hash; a later password change clears the finding because the
 * hash that was checked no longer matches the stored one.
 */
export class DemoAccountCheck {
  /** username -> password hash that verified against the documented default password */
  private readonly findings = new Map<string, string>();

  constructor(
    private readonly deps: AuthDeps,
    private readonly users: UserRepository,
  ) {}

  async Run(): Promise<string[]> {
    this.findings.clear();
    if (this.deps.config.demoShowcaseEnabled) {
      this.deps.logger.Warn(
        'SECURITY: DEMO_SHOWCASE_ENABLED is on; the showcase demo account is active. Use only for local demos.',
        { nodeEnv: this.deps.config.nodeEnv },
      );
    }
    for (const demo of DEMO_USERS) {
      const user = this.users.FindByUsername(demo.username);
      if (!user || user.isActive !== 1) continue;
      if (IsShowcaseRole(user.roleId) && !this.deps.config.demoShowcaseEnabled) continue;
      const result = await this.deps.hasher.Verify(demo.password, user.passwordHash);
      if (result.valid) this.findings.set(user.username, user.passwordHash);
    }
    const usernames = this.ListAccounts();
    if (usernames.length > 0) {
      this.deps.logger.Warn(
        'SECURITY: demo accounts still use their documented default passwords. Change or deactivate them before any real use.',
        { count: usernames.length, usernames: usernames.join(',') },
      );
    }
    return usernames;
  }

  /** Accounts that still carry the default password right now. */
  ListAccounts(): string[] {
    return [...this.findings.entries()]
      .filter(([username, hash]) => this.users.FindByUsername(username)?.passwordHash === hash)
      .map(([username]) => username);
  }

  /** Banner text for Admin users; null when nothing is left to fix. */
  GetNotice(): string | null {
    const count = this.ListAccounts().length;
    if (count === 0) return null;
    return `${count} demo account${count === 1 ? '' : 's'} still use${count === 1 ? 's' : ''} the documented default password. Change the password or deactivate the account before any real use.`;
  }
}
