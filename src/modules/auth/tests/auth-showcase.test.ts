import { describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import { GetLogger } from '../../../shared/logger';
import { DEMO_USERS } from '../data/demo-accounts';
import { PERMISSION_DEFINITIONS, SHOWCASE_BANNER } from '../data/permission-matrix';
import { PasswordHistoryRepository } from '../repository/password-history-repository';
import { LoadCommonPasswords } from '../service/common-passwords';
import { PasswordPolicyService } from '../service/password-policy-service';
import { Authed, CreateAuthKit, Http, LoginAs } from './helpers/auth-test-kit';

const SHOWCASE_USER = { username: 'demo', password: 'Showcase@2026' };

async function RawLogin(kit: Awaited<ReturnType<typeof CreateAuthKit>>, password = SHOWCASE_USER.password) {
  return Http(kit).post('/api/v1/auth/login').send({ username: SHOWCASE_USER.username, password });
}

describe('CHG-014 demo showcase role: reference data', () => {
  it('maps EVERY permission to the showcase role and leaves the six real roles unchanged', async () => {
    const kit = await CreateAuthKit();
    const held = (
      kit.db.prepare("SELECT permission_id AS id FROM role_permissions WHERE role_id = 'showcase'").all() as Array<{
        id: string;
      }>
    ).map((row) => row.id);
    expect(held.sort()).toEqual(PERMISSION_DEFINITIONS.map((item) => item.id).sort());
    const role = kit.db.prepare("SELECT name, description FROM roles WHERE id = 'showcase'").get();
    expect(role).toEqual({ name: 'Showcase', description: 'Demo presenter: every permission, for demonstrations only' });
    const adminHasClinical = kit.db
      .prepare("SELECT 1 FROM role_permissions WHERE role_id = 'admin' AND permission_id = 'notes.write'")
      .get();
    expect(adminHasClinical).toBeUndefined();
  });

  it('seeds the demo user idempotently with a doctor profile', async () => {
    const kit = await CreateAuthKit();
    const rows = kit.db.prepare("SELECT role_id AS roleId, display_name AS name FROM users WHERE username = 'demo'").all();
    expect(rows).toEqual([{ roleId: 'showcase', name: 'Demo Presenter' }]);
    expect(DEMO_USERS.filter((user) => user.username === 'demo')).toHaveLength(1);
  });

  it('the documented password passes the real password policy (no policy weakening)', async () => {
    const kit = await CreateAuthKit();
    const policy = new PasswordPolicyService({
      minLength: kit.config.passwordMinLength,
      blocklist: LoadCommonPasswords(kit.config.appRoot, GetLogger('TEST')),
      hasher: kit.hasher,
      history: new PasswordHistoryRepository(kit.db),
    });
    expect(kit.config.passwordMinLength).toBe(12);
    expect(await policy.Check(SHOWCASE_USER.password, { username: 'demo', userId: null })).toEqual([]);
  });
});

describe('CHG-014 DEMO_SHOWCASE_ENABLED = false (default)', () => {
  it('defaults to false', async () => {
    const kit = await CreateAuthKit();
    expect(kit.config.demoShowcaseEnabled).toBe(false);
  });

  it('refuses login with the generic response and audits it, same as a wrong password', async () => {
    const kit = await CreateAuthKit();
    const refused = await RawLogin(kit);
    const wrong = await Http(kit).post('/api/v1/auth/login').send({ username: 'admin', password: 'nope-nope-nope' });
    expect(refused.status).toBe(401);
    expect(refused.body.error.message).toBe(wrong.body.error.message);
    expect(refused.body.error.code).toBe(wrong.body.error.code);
    const entry = kit.audit.find((item) => item.event.action === 'auth.login.failed' && item.event.username === 'demo');
    expect(entry?.event.summary).toBe('showcase role disabled');
    expect(JSON.stringify(entry?.event)).not.toContain(SHOWCASE_USER.password);
  });

  it('hides the role from GET /roles and rejects assigning it (create and update)', async () => {
    const kit = await CreateAuthKit();
    const admin = await LoginAs(kit, 'admin');
    const roles = await Authed(kit, admin).get('/roles');
    expect((roles.body.data as Array<{ id: string }>).map((role) => role.id)).not.toContain('showcase');
    const create = await Authed(kit, admin).post('/users').send({
      username: 'wannabe1',
      displayName: 'Want Be',
      roleId: 'showcase',
      initialPassword: 'TempPass@2026x',
    });
    expect(create.status).toBe(400);
    expect(create.body.error.fieldErrors.roleId).toEqual(['Unknown role']);
    const reception = kit.db.prepare("SELECT id FROM users WHERE username = 'reception1'").get() as { id: string };
    const update = await Authed(kit, admin).patch(`/users/${reception.id}`).send({ roleId: 'showcase' });
    expect(update.status).toBe(400);
  });

  it('does not list the presenter as a doctor', async () => {
    const kit = await CreateAuthKit();
    const doctors = await Authed(kit, await LoginAs(kit, 'admin')).get('/doctors');
    expect((doctors.body.data as Array<{ name: string }>).map((doctor) => doctor.name)).not.toContain('Demo Presenter');
  });

  it('hides the demo user from every lookup by id: read, update, reset, deactivate and activate answer 404 (R2-13)', async () => {
    const kit = await CreateAuthKit();
    const admin = await LoginAs(kit, 'admin');
    const demo = kit.db.prepare("SELECT id FROM users WHERE username = 'demo'").get() as { id: string };
    const before = kit.db.prepare("SELECT password_hash AS hash, is_active AS active FROM users WHERE id = ?").get(demo.id);
    expect((await Authed(kit, admin).get(`/users/${demo.id}`)).status).toBe(404);
    expect((await Authed(kit, admin).patch(`/users/${demo.id}`).send({ displayName: 'Renamed' })).status).toBe(404);
    expect(
      (await Authed(kit, admin).post(`/users/${demo.id}/reset-password`).send({ newPassword: 'Another@Pass2026x' })).status,
    ).toBe(404);
    expect((await Authed(kit, admin).post(`/users/${demo.id}/reset-password`).send({})).status).toBe(404);
    expect((await Authed(kit, admin).post(`/users/${demo.id}/deactivate`).send({})).status).toBe(404);
    expect((await Authed(kit, admin).post(`/users/${demo.id}/activate`).send({})).status).toBe(404);
    expect(kit.db.prepare("SELECT password_hash AS hash, is_active AS active FROM users WHERE id = ?").get(demo.id)).toEqual(before);
    expect(kit.db.prepare("SELECT display_name AS name FROM users WHERE id = ?").get(demo.id)).toEqual({ name: 'Demo Presenter' });
  });

  it('role assignment of the hidden role answers "Unknown role" for create and for an update that targets another user', async () => {
    const kit = await CreateAuthKit();
    const admin = await LoginAs(kit, 'admin');
    const reception = kit.db.prepare("SELECT id FROM users WHERE username = 'reception1'").get() as { id: string };
    const update = await Authed(kit, admin).patch(`/users/${reception.id}`).send({ roleId: 'showcase' });
    expect(update.status).toBe(400);
    expect(update.body.error.fieldErrors.roleId).toEqual(['Unknown role']);
    const row = kit.db.prepare('SELECT role_id AS roleId FROM users WHERE id = ?').get(reception.id);
    expect(row).toEqual({ roleId: 'receptionist' });
  });

  it('does not list the demo user in GET /users', async () => {
    const kit = await CreateAuthKit();
    const admin = await LoginAs(kit, 'admin');
    const list = await Authed(kit, admin).get('/users?pageSize=100');
    expect((list.body.data as Array<{ username: string }>).map((user) => user.username)).not.toContain('demo');
  });

  it('an open showcase session stops resolving when the flag is switched off', async () => {
    const kit = await CreateAuthKit({ config: { demoShowcaseEnabled: true } });
    const session = await LoginAs(kit, 'demo', SHOWCASE_USER.password);
    expect((await Authed(kit, session).get('/auth/me')).status).toBe(200);
    (kit.config as { demoShowcaseEnabled: boolean }).demoShowcaseEnabled = false;
    expect((await Authed(kit, session).get('/auth/me')).status).toBe(401);
  });
});

describe('CHG-014 DEMO_SHOWCASE_ENABLED = true', () => {
  it('allows login, returns the banner and every permission', async () => {
    const kit = await CreateAuthKit({ config: { demoShowcaseEnabled: true } });
    const login = await RawLogin(kit);
    expect(login.status).toBe(200);
    const user = login.body.data.user as { roleId: string; permissions: string[]; securityNotice: string };
    expect(user.roleId).toBe('showcase');
    expect(user.securityNotice).toBe(SHOWCASE_BANNER);
    expect([...user.permissions].sort()).toEqual(PERMISSION_DEFINITIONS.map((item) => item.id).sort());
    const session = await LoginAs(kit, 'demo', SHOWCASE_USER.password);
    const me = await Authed(kit, session).get('/auth/me');
    expect(me.body.data.securityNotice).toBe(SHOWCASE_BANNER);
    expect(kit.Actions()).toContain('auth.login.success');
  });

  it('shows the role in GET /roles, lists the presenter as a doctor and keeps other roles without the banner', async () => {
    const kit = await CreateAuthKit({ config: { demoShowcaseEnabled: true } });
    const admin = await LoginAs(kit, 'admin');
    const roles = await Authed(kit, admin).get('/roles');
    const showcase = (roles.body.data as Array<{ id: string; permissions: string[] }>).find((role) => role.id === 'showcase');
    expect(showcase?.permissions).toHaveLength(PERMISSION_DEFINITIONS.length);
    const doctors = await Authed(kit, admin).get('/doctors');
    expect((doctors.body.data as Array<{ name: string }>).map((doctor) => doctor.name)).toContain('Demo Presenter');
    const doctorLogin = await Http(kit).post('/api/v1/auth/login').send({ username: 'doctor1', password: 'Doctor@123456' });
    expect(doctorLogin.body.data.user.securityNotice).toBeNull();
  });

  it('keeps the doctor profile when an admin edits the presenter', async () => {
    const kit = await CreateAuthKit({ config: { demoShowcaseEnabled: true } });
    const admin = await LoginAs(kit, 'admin');
    const demo = kit.db.prepare("SELECT id FROM users WHERE username = 'demo'").get() as { id: string };
    const response = await Authed(kit, admin).patch(`/users/${demo.id}`).send({ displayName: 'Demo Presenter' });
    expect(response.status).toBe(200);
    expect(response.body.data.staff.isDoctor).toBe(true);
  });

  it('flag on: GET /users/:id, reset-password and role assignment of the demo user work (R2-13)', async () => {
    const kit = await CreateAuthKit({ config: { demoShowcaseEnabled: true } });
    const admin = await LoginAs(kit, 'admin');
    const demo = kit.db.prepare("SELECT id FROM users WHERE username = 'demo'").get() as { id: string };
    const read = await Authed(kit, admin).get(`/users/${demo.id}`);
    expect(read.status).toBe(200);
    expect(read.body.data.username).toBe('demo');
    const reset = await Authed(kit, admin).post(`/users/${demo.id}/reset-password`).send({});
    expect(reset.status).toBe(200);
    expect(typeof reset.body.data.temporaryPassword).toBe('string');
    const reception = kit.db.prepare("SELECT id FROM users WHERE username = 'reception1'").get() as { id: string };
    const assign = await Authed(kit, admin).patch(`/users/${reception.id}`).send({ roleId: 'showcase' });
    expect(assign.status).toBe(200);
    expect(assign.body.data.roleId).toBe('showcase');
    const list = await Authed(kit, admin).get('/users?pageSize=100');
    expect((list.body.data as Array<{ username: string }>).map((user) => user.username)).toContain('demo');
  });

  it('every route still declares a permission (FindUnauthorizedRoutes is clean)', async () => {
    const kit = await CreateAuthKit({ config: { demoShowcaseEnabled: true } });
    expect(FindUnauthorizedRoutes(kit.module.router, ['POST /auth/login'])).toEqual([]);
  });
});
