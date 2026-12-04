import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import { PERMISSION_DEFINITIONS, ROLE_DEFINITIONS, ROLE_IDS } from '../data/permission-matrix';
import { Authed, CreateAuthKit, FindUser, LoginAs } from './helpers/auth-test-kit';

interface RouteCase {
  method: 'get' | 'post' | 'patch';
  path: string;
  permission: string;
  body?: object;
}

const ROUTES: RouteCase[] = [
  { method: 'get', path: '/users', permission: 'users.read' },
  { method: 'post', path: '/users', permission: 'users.manage', body: {} },
  { method: 'get', path: '/users/x', permission: 'users.read' },
  { method: 'patch', path: '/users/x', permission: 'users.manage', body: {} },
  { method: 'post', path: '/users/x/activate', permission: 'users.manage', body: {} },
  { method: 'post', path: '/users/x/deactivate', permission: 'users.manage', body: {} },
  { method: 'post', path: '/users/x/reset-password', permission: 'users.manage', body: {} },
  { method: 'get', path: '/roles', permission: 'users.read' },
  { method: 'get', path: '/doctors', permission: 'appointments.read' },
  { method: 'post', path: '/break-glass', permission: 'breakglass.use', body: {} },
  { method: 'post', path: '/break-glass/x/end', permission: 'breakglass.use', body: {} },
  { method: 'get', path: '/break-glass', permission: 'breakglass.review' },
  { method: 'post', path: '/break-glass/x/review', permission: 'breakglass.review', body: {} },
  { method: 'post', path: '/auth/change-password', permission: 'auth.changeOwnPassword', body: {} },
];

function Call(
  client: { get(p: string): request.Test; post(p: string): request.Test; patch(p: string): request.Test },
  method: RouteCase['method'],
  path: string,
): request.Test {
  return client[method](path);
}

const ROLE_USERNAMES = new Map<string, string>([
  ['admin', 'admin'],
  ['doctor', 'doctor1'],
  ['nurse', 'nurse1'],
  ['receptionist', 'reception1'],
  ['billing_clerk', 'billing1'],
  ['pharmacist', 'pharmacist1'],
]);

describe('US-AUT-002 RBAC reference data (security-design 4.1)', () => {
  it('seeds every role and every permission and maps them exactly as the matrix', async () => {
    const kit = await CreateAuthKit();
    const roles = kit.db.prepare('SELECT id FROM roles ORDER BY id').all() as Array<{ id: string }>;
    // CHG-014: the demo-only `showcase` role is seeded in addition to the six real roles.
    expect(roles.map((row) => row.id)).toEqual([...ROLE_IDS, 'showcase'].sort());
    expect(ROLE_DEFINITIONS).toHaveLength(6);
    const permissions = kit.db.prepare('SELECT id FROM permissions').all() as Array<{ id: string }>;
    expect(permissions).toHaveLength(PERMISSION_DEFINITIONS.length);
    for (const permission of PERMISSION_DEFINITIONS) {
      const granted = kit.db
        .prepare('SELECT role_id AS roleId FROM role_permissions WHERE permission_id = ? ORDER BY role_id')
        .all(permission.id) as Array<{ roleId: string }>;
      expect(granted.map((row) => row.roleId)).toEqual([...permission.roles, 'showcase'].sort());
    }
  });

  it('keeps the principle of least privilege on key permissions (matrix spot checks)', async () => {
    const kit = await CreateAuthKit();
    const Has = (role: string, permission: string): boolean =>
      kit.db
        .prepare('SELECT 1 FROM role_permissions WHERE role_id = ? AND permission_id = ?')
        .get(role, permission) !== undefined;
    expect(Has('admin', 'users.manage')).toBe(true);
    expect(Has('admin', 'visits.read')).toBe(false);
    expect(Has('admin', 'notes.write')).toBe(false);
    expect(Has('doctor', 'notes.sign')).toBe(true);
    expect(Has('nurse', 'notes.sign')).toBe(false);
    expect(Has('nurse', 'lab.result')).toBe(true);
    expect(Has('receptionist', 'patients.read_full')).toBe(true);
    expect(Has('billing_clerk', 'patients.read_full')).toBe(false);
    expect(Has('admin', 'appointments.cancel')).toBe(true);
    expect(Has('admin', 'appointments.book')).toBe(false);
    expect(Has('admin', 'refunds.approve')).toBe(true);
    expect(Has('billing_clerk', 'refunds.approve')).toBe(false);
    expect(Has('pharmacist', 'inventory.dispense')).toBe(true);
    expect(Has('doctor', 'inventory.read')).toBe(true);
    expect(Has('doctor', 'breakglass.use')).toBe(true);
    expect(Has('nurse', 'breakglass.use')).toBe(true);
    expect(Has('admin', 'breakglass.review')).toBe(true);
    expect(Has('doctor', 'breakglass.review')).toBe(false);
  });

  it('is idempotent: re-running the seed changes nothing', async () => {
    const kit = await CreateAuthKit();
    const count = (table: string): number =>
      (kit.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    const before = [
      count('users'),
      count('roles'),
      count('permissions'),
      count('role_permissions'),
      count('staff_profiles'),
    ];
    const { autSeedStep } = await import('../../../../database/seeds/steps/aut-seed');
    const { CreateSyntheticGenerator, DEFAULT_SYNTHETIC_CONFIG } =
      await import('../../../../database/seeds/synthetic-data');
    await autSeedStep.Run({
      config: kit.config,
      db: kit.db,
      logger: kit.ctx.logger,
      clock: kit.ctx.clock,
      ids: kit.ctx.ids,
      cipher: kit.ctx.crypto.cipher,
      blindIndex: kit.ctx.crypto.blindIndex,
      passwordHasher: kit.hasher,
      synthetic: CreateSyntheticGenerator(1),
      syntheticConfig: DEFAULT_SYNTHETIC_CONFIG,
    });
    expect([
      count('users'),
      count('roles'),
      count('permissions'),
      count('role_permissions'),
      count('staff_profiles'),
    ]).toEqual(before);
    expect(before[0]).toBe(9); // CHG-014: 8 + the demo-only showcase presenter
  });
});

describe('US-AUT-002 server-side enforcement on every route (G-13)', () => {
  it('has no route without Authorize/RequireSession except POST /auth/login', async () => {
    const kit = await CreateAuthKit();
    expect(FindUnauthorizedRoutes(kit.module.router, ['POST /auth/login'])).toEqual([]);
    expect(FindUnauthorizedRoutes(kit.module.router, [])).toEqual(['POST /auth/login']);
  });

  it('returns 401 without a session on every protected endpoint (TC-AUT-009)', async () => {
    const kit = await CreateAuthKit();
    for (const route of ROUTES) {
      const response = await Call(request(kit.app), route.method, `/api/v1${route.path}`).send(
        route.body ?? {},
      );
      expect(response.status, `${route.method} ${route.path}`).toBe(401);
    }
    for (const path of ['/auth/me', '/auth/csrf']) {
      expect((await request(kit.app).get(`/api/v1${path}`)).status).toBe(401);
    }
  });

  it('denies every route to roles lacking the permission and audits the denial (TC-AUT-007, AC-AUT-002-2)', async () => {
    const kit = await CreateAuthKit();
    for (const roleId of ROLE_IDS) {
      const session = await LoginAs(kit, ROLE_USERNAMES.get(roleId) ?? '');
      const held = new Set(PERMISSION_DEFINITIONS.filter((p) => p.roles.includes(roleId)).map((p) => p.id));
      for (const route of ROUTES.filter((candidate) => !held.has(candidate.permission))) {
        const before = kit.audit.length;
        const response = await Call(Authed(kit, session), route.method, route.path).send(route.body ?? {});
        expect(response.status, `${roleId} ${route.method} ${route.path}`).toBe(403);
        expect(response.body.error.code).toBe('FORBIDDEN');
        expect(kit.audit.slice(before).some((entry) => entry.event.action === 'rbac.denied')).toBe(true);
      }
    }
  });

  it('lets the permitted role through (not 401/403)', async () => {
    const kit = await CreateAuthKit();
    const admin = await LoginAs(kit, 'admin');
    for (const path of ['/users', '/roles', '/break-glass']) {
      expect((await Authed(kit, admin).get(path)).status).toBe(200);
    }
    const doctor = await LoginAs(kit, 'doctor1');
    expect((await Authed(kit, doctor).get('/doctors')).status).toBe(200);
  });

  it('blocks every non-/auth route while a password change is pending but allows /auth/*', async () => {
    const kit = await CreateAuthKit();
    kit.db.prepare("UPDATE users SET must_change_password = 1 WHERE username = 'admin'").run();
    const admin = await LoginAs(kit, 'admin');
    const blocked = await Authed(kit, admin).get('/users');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');
    expect((await Authed(kit, admin).get('/auth/me')).body.data.mustChangePassword).toBe(true);
    const changed = await Authed(kit, admin)
      .post('/auth/change-password')
      .send({ currentPassword: 'Admin@123456', newPassword: 'Clinic#Secure2026' });
    expect(changed.status).toBe(200);
    expect(FindUser(kit.db, 'admin').mustChangePassword).toBe(0);
    expect((await Authed(kit, admin).get('/users')).status).toBe(200);
  });

  it('denies by default when a role has no mapping at all (TC-AUT-032)', async () => {
    const kit = await CreateAuthKit();
    kit.db
      .prepare("INSERT INTO roles (id, name, description) VALUES ('ghost', 'Ghost', 'no permissions')")
      .run();
    kit.db.prepare("UPDATE users SET role_id = 'ghost' WHERE username = 'nurse1'").run();
    const session = await LoginAs(kit, 'nurse1');
    expect((await Authed(kit, session).get('/users')).status).toBe(403);
    expect((await Authed(kit, session).get('/auth/me')).body.data.permissions).toEqual([]);
  });
});
