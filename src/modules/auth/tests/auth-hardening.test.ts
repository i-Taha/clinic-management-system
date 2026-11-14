import { describe, expect, it } from 'vitest';
import { UserRepository } from '../repository/user-repository';
import { BuildAuthDeps } from '../service/auth-services';
import { DemoAccountCheck } from '../service/demo-account-check';
import { Authed, CreateAuthKit, FindUser, Http, LoginAs } from './helpers/auth-test-kit';

const NEW_USER = {
  username: 'adminmade1',
  displayName: 'Admin Made',
  roleId: 'doctor',
  initialPassword: 'TempPass@2026x',
};

describe('F-04 admin-created and admin-reset accounts always force a password change', () => {
  it('create forces the change even when forcePasswordChangeOnFirstLogin is false', async () => {
    const kit = await CreateAuthKit({ config: { forcePasswordChangeOnFirstLogin: false } });
    expect(FindUser(kit.db, 'doctor1').mustChangePassword).toBe(0); // seeded demo account: setting applies
    const admin = await LoginAs(kit, 'admin');
    expect((await Authed(kit, admin).post('/users').send(NEW_USER)).status).toBe(201);
    expect(FindUser(kit.db, 'adminmade1').mustChangePassword).toBe(1);
    const login = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: NEW_USER.username, password: NEW_USER.initialPassword });
    expect(login.body.data.user.mustChangePassword).toBe(true);
    const cookie = login.headers['set-cookie'] as unknown as string[];
    const blocked = await Http(kit).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(blocked.body.data.mustChangePassword).toBe(true);
  });

  it('reset with a chosen password also forces the change', async () => {
    const kit = await CreateAuthKit();
    const admin = await LoginAs(kit, 'admin');
    const nurse = await LoginAs(kit, 'nurse1');
    const reset = await Authed(kit, admin)
      .post(`/users/${nurse.userId}/reset-password`)
      .send({ newPassword: 'ChosenByAdmin@2026' });
    expect(reset.status).toBe(200);
    expect(FindUser(kit.db, 'nurse1').mustChangePassword).toBe(1);
  });
});

describe('F-16 demo accounts with default passwords', () => {
  it('finds seeded accounts, warns without printing passwords, and clears a finding after a password change', async () => {
    const kit = await CreateAuthKit();
    const warnings: Array<{ message: string; meta: unknown }> = [];
    const deps = {
      ...BuildAuthDeps(kit.ctx),
      logger: {
        ...kit.ctx.logger,
        Warn: (message: string, meta?: unknown) => void warnings.push({ message, meta }),
      },
    };
    const check = new DemoAccountCheck(deps, new UserRepository(kit.db));
    const found = await check.Run();
    expect(found).toHaveLength(8);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.message).toMatch(/demo accounts still use/);
    expect(JSON.stringify(warnings)).not.toMatch(/Admin@123456|Doctor@123456|Nurse@123456/);
    expect(check.GetNotice()).toMatch(/^8 demo accounts still use/);

    const admin = await LoginAs(kit, 'admin');
    await Authed(kit, admin)
      .post(`/users/${(await LoginAs(kit, 'nurse1')).userId}/reset-password`)
      .send({});
    expect(check.ListAccounts()).not.toContain('nurse1');
    expect(check.ListAccounts()).toHaveLength(7);
  });

  it('is silent when no demo account has a default password', async () => {
    const kit = await CreateAuthKit({ seed: false });
    const check = new DemoAccountCheck(BuildAuthDeps(kit.ctx), new UserRepository(kit.db));
    expect(await check.Run()).toEqual([]);
    expect(check.GetNotice()).toBeNull();
  });
});
