import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as authModule from '..';
import manifestJson from '../module.manifest.json';
import { PERMISSION_DEFINITIONS } from '../data/permission-matrix';
import { Authed, CreateAuthKit, DEMO_PASSWORDS, FindUser, Http, LoginAs } from './helpers/auth-test-kit';

describe('AUT public interface contract (index.ts)', () => {
  it('exports exactly the documented surface', () => {
    expect(Object.keys(authModule).sort()).toEqual(
      [
        'manifest',
        'CreateModule',
        'GetCurrentUser',
        'ListDoctors',
        'GetStaffProfile',
        'HasPermission',
        'RegisterBreakGlassChecker',
      ].sort(),
    );
    expect(authModule.manifest.code).toBe('AUT');
    expect(authModule.manifest.core).toBe(true);
  });

  it('returns a module that provides the session port and declares its events', async () => {
    const kit = await CreateAuthKit();
    expect(kit.module.code).toBe('AUT');
    expect(kit.module.provides?.session?.ResolveSession).toBeTypeOf('function');
    expect(kit.module.router).toBeDefined();
    expect(authModule.manifest.eventsEmitted).toEqual([
      'UserLoggedIn',
      'UserLoggedOut',
      'UserDeactivated',
      'BreakGlassStarted',
    ]);
    expect(authModule.manifest.eventsConsumed).toEqual(['UserDeactivated']);
    expect(() => kit.module.Shutdown?.()).not.toThrow();
  });

  it('resolves sessions through the port exactly as SessionAuth expects (valid / expired / none)', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'doctor1');
    const token = decodeURIComponent(session.cookie.split('=')[1] ?? '');
    const port = kit.module.provides?.session;
    const resolved = port?.ResolveSession(token, '127.0.0.1');
    expect(resolved?.kind).toBe('valid');
    if (resolved?.kind === 'valid') {
      expect(resolved.session).toMatchObject({
        username: 'doctor1',
        roleId: 'doctor',
        mustChangePassword: false,
        idleTimeoutSeconds: 900,
      });
      expect(resolved.session.permissions).toContain('notes.sign');
      expect(resolved.session.csrfTokenHash).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(port?.ResolveSession('not-a-token', null)).toEqual({ kind: 'none' });
    kit.clock.Advance(16 * 60_000);
    expect(port?.ResolveSession(token, null)).toEqual({ kind: 'expired' });
  });

  it('offers GetCurrentUser, ListDoctors, GetStaffProfile and HasPermission to other modules', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'doctor1');
    const token = decodeURIComponent(session.cookie.split('=')[1] ?? '');
    expect(authModule.GetCurrentUser(token)?.username).toBe('doctor1');
    expect(authModule.GetCurrentUser('bad')).toBeNull();
    const doctors = authModule.ListDoctors();
    expect(doctors).toHaveLength(3);
    const first = doctors[0];
    expect(authModule.GetStaffProfile(first?.id ?? '')).toMatchObject({
      displayName: first?.name,
      isDoctor: 1,
    });
    expect(authModule.GetStaffProfile('missing')).toBeNull();
    expect(authModule.HasPermission(session.userId, 'notes.sign')).toBe(true);
    expect(authModule.HasPermission(session.userId, 'users.manage')).toBe(false);
    expect(authModule.HasPermission('missing', 'notes.sign')).toBe(false);
    kit.db.prepare('UPDATE users SET is_active = 0 WHERE id = ?').run(session.userId);
    expect(authModule.HasPermission(session.userId, 'notes.sign')).toBe(false);
  });

  it('keeps manifest permissions inside the seeded matrix and covers every permission the routes use', () => {
    const known = new Set(PERMISSION_DEFINITIONS.map((item) => item.id));
    for (const permission of manifestJson.permissions) expect(known.has(permission), permission).toBe(true);
    for (const item of manifestJson.ui.navItems)
      expect(known.has(item.permission), item.permission).toBe(true);
  });

  it('every permission declared by every module manifest exists in the seeded matrix (integration check)', () => {
    const known = new Set(PERMISSION_DEFINITIONS.map((item) => item.id));
    const root = resolve(process.cwd(), 'src', 'modules');
    const missing: string[] = [];
    for (const folder of readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
      const file = resolve(root, folder.name, 'module.manifest.json');
      if (!existsSync(file)) continue;
      const text = readFileSync(file, 'utf8');
      const manifest = JSON.parse(text) as { permissions?: string[] };
      for (const permission of manifest.permissions ?? []) {
        if (!known.has(permission)) missing.push(`${folder.name}:${permission}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('AUT seed (demo users)', () => {
  it('creates the six demo roles users plus two extra doctors, each with a staff profile', async () => {
    const kit = await CreateAuthKit();
    const rows = kit.db
      .prepare(
        'SELECT u.username, u.role_id AS roleId, s.is_doctor AS isDoctor FROM users u JOIN staff_profiles s ON s.user_id = u.id ORDER BY u.username',
      )
      .all() as Array<{ username: string; roleId: string; isDoctor: number }>;
    expect(rows.map((row) => row.username)).toEqual([
      'admin',
      'billing1',
      'demo', // CHG-014: demo-only showcase presenter
      'doctor1',
      'doctor2',
      'doctor3',
      'nurse1',
      'pharmacist1',
      'reception1',
    ]);
    expect(rows.filter((row) => row.isDoctor === 1)).toHaveLength(4); // 3 doctors + the showcase presenter
  });

  it('lets every documented demo account log in with its 12+ character demo password', async () => {
    const kit = await CreateAuthKit();
    for (const [username, password] of Object.entries(DEMO_PASSWORDS)) {
      expect(password.length).toBeGreaterThanOrEqual(12);
      const response = await Http(kit).post('/api/v1/auth/login').send({ username, password });
      expect(response.status, username).toBe(200);
    }
    const admin = await LoginAs(kit, 'admin');
    expect((await Authed(kit, admin).get('/auth/me')).body.data.displayName).toBe('System Administrator');
  });

  it('never stores plaintext demo passwords (salted PBKDF2 only) and honours forcePasswordChangeOnFirstLogin', async () => {
    const kit = await CreateAuthKit({ config: { forcePasswordChangeOnFirstLogin: true } });
    for (const [username, password] of Object.entries(DEMO_PASSWORDS)) {
      const user = FindUser(kit.db, username);
      expect(user.passwordHash.startsWith('pbkdf2-sha256$')).toBe(true);
      expect(user.passwordHash).not.toContain(password);
      expect(user.mustChangePassword).toBe(1);
    }
  });
});
