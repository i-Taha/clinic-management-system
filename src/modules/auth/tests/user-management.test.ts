import { describe, expect, it } from 'vitest';
import {
  Authed,
  CreateAuthKit,
  FindUser,
  Http,
  LoginAs,
  type AuthKit,
  type LoggedIn,
} from './helpers/auth-test-kit';

const NEW_USER = {
  username: 'testuser1',
  displayName: 'Test User One',
  roleId: 'receptionist',
  initialPassword: 'TempPass@2026x',
};

async function AdminKit(): Promise<{ kit: AuthKit; admin: LoggedIn }> {
  const kit = await CreateAuthKit();
  return { kit, admin: await LoginAs(kit, 'admin') };
}

describe('US-AUT-003 create and read users', () => {
  it('creates a user, audits it and the user can log in (AC-AUT-003-1, TC-AUT-010)', async () => {
    const { kit, admin } = await AdminKit();
    const response = await Authed(kit, admin).post('/users').send(NEW_USER);
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      username: 'testuser1',
      role: 'Receptionist',
      isActive: true,
      staff: { isDoctor: false },
    });
    expect(JSON.stringify(response.body)).not.toContain('pbkdf2');
    expect(kit.Actions()).toContain('user.created');
    const created = kit.audit.find((entry) => entry.event.action === 'user.created');
    expect(created?.hasDb).toBe(true);
    expect(JSON.stringify(created?.event)).not.toContain('TempPass');
    const login = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: 'testuser1', password: NEW_USER.initialPassword });
    expect(login.status).toBe(200);
  });

  it('rejects a duplicate username case-insensitively with a field error (AC-AUT-003-2, TC-AUT-011)', async () => {
    const { kit, admin } = await AdminKit();
    await Authed(kit, admin).post('/users').send(NEW_USER);
    const response = await Authed(kit, admin)
      .post('/users')
      .send({ ...NEW_USER, username: 'TESTUSER1' });
    expect(response.status).toBe(409);
    expect(response.body.error.fieldErrors.username).toEqual(['This username is already in use.']);
    expect(
      (kit.db.prepare("SELECT COUNT(*) AS n FROM users WHERE username = 'testuser1'").get() as { n: number })
        .n,
    ).toBe(1);
  });

  it('enforces username length 3..32 and the character set (TC-AUT-015)', async () => {
    const { kit, admin } = await AdminKit();
    const Create = (username: string) =>
      Authed(kit, admin)
        .post('/users')
        .send({ ...NEW_USER, username });
    expect((await Create('ab')).status).toBe(400);
    expect((await Create('abc')).status).toBe(201);
    expect((await Create('a'.repeat(32))).status).toBe(201);
    expect((await Create('a'.repeat(33))).status).toBe(400);
    expect((await Create('bad name')).status).toBe(400);
  });

  it('validates role, password policy and unknown fields on create', async () => {
    const { kit, admin } = await AdminKit();
    const badRole = await Authed(kit, admin)
      .post('/users')
      .send({ ...NEW_USER, roleId: 'wizard' });
    expect(badRole.status).toBe(400);
    expect(badRole.body.error.fieldErrors.roleId).toBeDefined();
    const weak = await Authed(kit, admin)
      .post('/users')
      .send({ ...NEW_USER, initialPassword: 'short' });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('PASSWORD_POLICY');
    expect(weak.body.error.fieldErrors.initialPassword.length).toBeGreaterThan(0);
    const extra = await Authed(kit, admin)
      .post('/users')
      .send({ ...NEW_USER, isAdmin: true });
    expect(extra.status).toBe(400);
  });

  it('stores salted hashes: same password gives different hashes with the algorithm and iterations (TC-AUT-020)', async () => {
    const { kit, admin } = await AdminKit();
    await Authed(kit, admin).post('/users').send(NEW_USER);
    await Authed(kit, admin)
      .post('/users')
      .send({ ...NEW_USER, username: 'testuser2' });
    const first = FindUser(kit.db, 'testuser1').passwordHash.split('$');
    const second = FindUser(kit.db, 'testuser2').passwordHash.split('$');
    expect(first[0]).toBe('pbkdf2-sha256');
    expect(Number(first[1])).toBe(kit.config.pbkdf2Iterations);
    expect(first[2]).not.toBe(second[2]);
    expect(first[3]).not.toBe(second[3]);
  });

  it('sets must_change_password from forcePasswordChangeOnFirstLogin (G-17)', async () => {
    const kit = await CreateAuthKit({ config: { forcePasswordChangeOnFirstLogin: true } });
    expect(FindUser(kit.db, 'doctor1').mustChangePassword).toBe(1);
    const admin = await LoginAs(kit, 'admin');
    expect((await Authed(kit, admin).get('/auth/me')).body.data.mustChangePassword).toBe(true);
  });

  it('lists with search, role and active filters and pagination; rejects unknown params', async () => {
    const { kit, admin } = await AdminKit();
    const all = await Authed(kit, admin).get('/users?pageSize=100');
    expect(all.body.meta.total).toBe(8);
    const search = await Authed(kit, admin).get('/users?q=alice');
    expect(search.body.data.map((u: { username: string }) => u.username)).toEqual(['doctor1']);
    const doctors = await Authed(kit, admin).get('/users?role=doctor');
    expect(doctors.body.meta.total).toBe(3);
    const page = await Authed(kit, admin).get('/users?page=2&pageSize=5');
    expect(page.body.data).toHaveLength(3);
    expect((await Authed(kit, admin).get('/users?active=false')).body.meta.total).toBe(0);
    expect((await Authed(kit, admin).get('/users?bogus=1')).status).toBe(400);
    expect((await Authed(kit, admin).get('/users?q=%25')).body.meta.total).toBe(0);
    expect((await Authed(kit, admin).get('/users/missing-id')).status).toBe(404);
  });

  it('lists roles with permission lists and the seeded doctors for scheduling', async () => {
    const { kit, admin } = await AdminKit();
    const roles = await Authed(kit, admin).get('/roles');
    expect(roles.body.data).toHaveLength(6);
    expect(roles.body.data.find((r: { id: string }) => r.id === 'doctor').permissions).toContain(
      'notes.sign',
    );
    const doctor = await LoginAs(kit, 'doctor1');
    const doctors = await Authed(kit, doctor).get('/doctors');
    expect(doctors.body.data.map((d: { name: string }) => d.name)).toEqual([
      'Dr. Alice Morgan',
      'Dr. Priyanka Rao',
      'Dr. Samuel Lee',
    ]);
    expect(doctors.body.data[0]).toMatchObject({ specialty: 'General Practice' });
    expect(doctors.body.data[0].id).not.toBe(doctors.body.data[0].userId);
  });
});

describe('US-AUT-003 edit, deactivate, reactivate, reset', () => {
  it('creates doctors with a staff profile and restricts isDoctor to the Doctor role', async () => {
    const { kit, admin } = await AdminKit();
    const doctor = await Authed(kit, admin)
      .post('/users')
      .send({
        ...NEW_USER,
        username: 'doc.new',
        roleId: 'doctor',
        specialty: 'Pediatrics',
        calendarColor: '#112233',
      });
    expect(doctor.body.data.staff).toMatchObject({
      isDoctor: true,
      specialty: 'Pediatrics',
      calendarColor: '#112233',
    });
    const nurse = await Authed(kit, admin)
      .post('/users')
      .send({ ...NEW_USER, username: 'nurse.new', roleId: 'nurse', isDoctor: true });
    expect(nurse.status).toBe(400);
    expect(nurse.body.error.fieldErrors.isDoctor).toBeDefined();
  });

  it('edits display name and role; a role change revokes the user sessions', async () => {
    const { kit, admin } = await AdminKit();
    const nurse = await LoginAs(kit, 'nurse1');
    const patch = await Authed(kit, admin)
      .patch(`/users/${nurse.userId}`)
      .send({ displayName: 'Nora B.', roleId: 'receptionist' });
    expect(patch.status).toBe(200);
    expect(patch.body.data).toMatchObject({ displayName: 'Nora B.', role: 'Receptionist' });
    expect((await Authed(kit, nurse).get('/auth/me')).status).toBe(401);
    expect(kit.Actions()).toContain('user.updated');
    const clear = await Authed(kit, admin)
      .patch(`/users/${nurse.userId}`)
      .send({ specialty: null, calendarColor: '#abcdef' });
    expect(clear.body.data.staff).toMatchObject({ specialty: null, calendarColor: '#abcdef' });
    expect((await Authed(kit, admin).patch(`/users/${nurse.userId}`).send({ roleId: 'wizard' })).status).toBe(
      400,
    );
    expect((await Authed(kit, admin).patch('/users/missing').send({ displayName: 'x' })).status).toBe(404);
  });

  it('deactivates: sessions revoked, login refused, event and audit emitted (TC-AUT-012)', async () => {
    const { kit, admin } = await AdminKit();
    const user = await LoginAs(kit, 'reception1');
    const response = await Authed(kit, admin).post(`/users/${user.userId}/deactivate`).send({});
    expect(response.body.data.isActive).toBe(false);
    expect((await Authed(kit, user).get('/auth/me')).status).toBe(401);
    const login = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: 'reception1', password: 'Reception@123456' });
    expect(login.status).toBe(401);
    expect(kit.published).toContainEqual({ name: 'UserDeactivated', payload: { userId: user.userId } });
    expect(kit.Actions()).toContain('user.deactivated');
    expect((await Authed(kit, admin).post(`/users/${user.userId}/deactivate`).send({})).status).toBe(409);
    expect((await Authed(kit, admin).get('/doctors')).body.data.length).toBe(3);
  });

  it('reactivates a user who can then log in again', async () => {
    const { kit, admin } = await AdminKit();
    const target = FindUser(kit.db, 'billing1');
    await Authed(kit, admin).post(`/users/${target.id}/deactivate`).send({});
    const response = await Authed(kit, admin).post(`/users/${target.id}/activate`).send({});
    expect(response.body.data.isActive).toBe(true);
    expect(kit.Actions()).toContain('user.reactivated');
    await LoginAs(kit, 'billing1');
    expect((await Authed(kit, admin).post(`/users/${target.id}/activate`).send({})).status).toBe(409);
  });

  it('removes deactivated doctors from the doctors list', async () => {
    const { kit, admin } = await AdminKit();
    const doctor = FindUser(kit.db, 'doctor2');
    await Authed(kit, admin).post(`/users/${doctor.id}/deactivate`).send({});
    const list = await Authed(kit, admin).get('/doctors');
    expect(list.status).toBe(200);
    expect(list.body.data.map((d: { name: string }) => d.name)).not.toContain('Dr. Samuel Lee');
    expect(list.body.data).toHaveLength(2);
  });

  it('protects the last active Admin from deactivation and role change (AC-AUT-003-3, BR-AUT-09) (TC-AUT-033)', async () => {
    const { kit, admin } = await AdminKit();
    const deactivate = await Authed(kit, admin).post(`/users/${admin.userId}/deactivate`).send({});
    expect(deactivate.status).toBe(422);
    expect(deactivate.body.error.rule).toBe('BR-AUT-09');
    expect((await Authed(kit, admin).patch(`/users/${admin.userId}`).send({ roleId: 'nurse' })).status).toBe(
      422,
    );
    const second = await Authed(kit, admin)
      .post('/users')
      .send({ ...NEW_USER, username: 'admin2', roleId: 'admin' });
    expect(second.status).toBe(201);
    expect((await Authed(kit, admin).post(`/users/${second.body.data.id}/deactivate`).send({})).status).toBe(
      200,
    );
    expect((await Authed(kit, admin).post(`/users/${admin.userId}/deactivate`).send({})).status).toBe(422);
  });

  it('resets a password: temporary password shown once, old stops working, change forced (AC-AUT-003-4)', async () => {
    const { kit, admin } = await AdminKit();
    const nurse = await LoginAs(kit, 'nurse1');
    const reset = await Authed(kit, admin).post(`/users/${nurse.userId}/reset-password`).send({});
    const temp = reset.body.data.temporaryPassword as string;
    expect(temp).toHaveLength(16);
    expect((await Authed(kit, nurse).get('/auth/me')).status).toBe(401);
    expect(
      (await Http(kit).post('/api/v1/auth/login').send({ username: 'nurse1', password: 'Nurse@123456' }))
        .status,
    ).toBe(401);
    const login = await Http(kit).post('/api/v1/auth/login').send({ username: 'nurse1', password: temp });
    expect(login.body.data.user.mustChangePassword).toBe(true);
    expect(JSON.stringify(kit.audit)).not.toContain(temp);
    expect(kit.Actions()).toContain('user.password_reset');
  });

  it('resets with a supplied password only if it meets the policy, and unlocks the account', async () => {
    const { kit, admin } = await AdminKit();
    const target = FindUser(kit.db, 'pharmacist1');
    kit.db
      .prepare("UPDATE users SET failed_attempts = 3, locked_until = '2099-01-01T00:00:00.000Z' WHERE id = ?")
      .run(target.id);
    const weak = await Authed(kit, admin)
      .post(`/users/${target.id}/reset-password`)
      .send({ newPassword: 'password1234' });
    expect(weak.status).toBe(400);
    const ok = await Authed(kit, admin)
      .post(`/users/${target.id}/reset-password`)
      .send({ newPassword: 'Clinic#Secure2026' });
    expect(ok.body.data).toEqual({});
    expect(FindUser(kit.db, 'pharmacist1').lockedUntil).toBeNull();
    expect(
      (
        await Http(kit)
          .post('/api/v1/auth/login')
          .send({ username: 'pharmacist1', password: 'Clinic#Secure2026' })
      ).status,
    ).toBe(200);
  });

  it('refuses user management to non-admins (AC-AUT-003-5, TC-AUT-014)', async () => {
    const kit = await CreateAuthKit();
    const doctor = await LoginAs(kit, 'doctor1');
    expect((await Authed(kit, doctor).post('/users').send(NEW_USER)).status).toBe(403);
    expect((await Authed(kit, doctor).get('/users')).status).toBe(403);
  });

  it('rolls back the user row when the audit write fails (audit is in the same transaction)', async () => {
    const { kit, admin } = await AdminKit();
    kit.FailAuditFor('user.created');
    const response = await Authed(kit, admin).post('/users').send(NEW_USER);
    expect(response.status).toBe(500);
    expect(FindUser(kit.db, 'testuser1')).toBeUndefined();
    kit.FailAuditFor(null);
  });

  it('revokes sessions when UserDeactivated is received from elsewhere (idempotent subscriber)', async () => {
    const { kit } = await AdminKit();
    const nurse = await LoginAs(kit, 'nurse1');
    const subscription = kit.module.subscriptions?.[0];
    expect(subscription?.event).toBe('UserDeactivated');
    await (subscription?.handler as (payload: { userId: string }) => void)({ userId: nurse.userId });
    await (subscription?.handler as (payload: { userId: string }) => void)({ userId: nurse.userId });
    expect((await Authed(kit, nurse).get('/auth/me')).status).toBe(401);
  });
});
