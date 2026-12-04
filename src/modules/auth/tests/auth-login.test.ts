import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { BuildAuthServices } from '../service/auth-services';
import { Authed, CreateAuthKit, FindUser, Http, LoginAs, START_TIME } from './helpers/auth-test-kit';

const MINUTE_MS = 60_000;

describe('US-AUT-001 login and logout', () => {
  it('logs in with valid credentials, returns the shell contract and sets a hardened cookie (TC-AUT-001) (TC-AUD-001)', async () => {
    const kit = await CreateAuthKit();
    const response = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: 'nurse1', password: 'Nurse@123456' });

    expect(response.status).toBe(200);
    const { user, csrfToken } = response.body.data;
    expect(user).toMatchObject({
      username: 'nurse1',
      displayName: 'Nora Bennett',
      role: 'Nurse',
      roleId: 'nurse',
      mustChangePassword: false,
      idleTimeoutSeconds: 900,
    });
    expect(user.permissions).toContain('vitals.write');
    expect(user.permissions).not.toContain('users.manage');
    expect(csrfToken).toMatch(/^[0-9a-f]{64}$/);
    const cookie = (response.headers['set-cookie'] as unknown as string[])[0] ?? '';
    expect(cookie).toContain('cms_session=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).not.toContain(user.id);
    expect(kit.Actions()).toContain('auth.login.success');
    expect(kit.published).toContainEqual({ name: 'UserLoggedIn', payload: { userId: user.id } });
  });

  it('stores only the SHA-256 of the session token and a new token per login (fixation) (TC-SEC-012)', async () => {
    const kit = await CreateAuthKit();
    const first = await LoginAs(kit, 'nurse1');
    const second = await LoginAs(kit, 'nurse1');
    expect(first.cookie).not.toBe(second.cookie);
    const rows = kit.db.prepare('SELECT token_hash AS tokenHash FROM sessions').all() as Array<{
      tokenHash: string;
    }>;
    const token = first.cookie.split('=')[1] ?? '';
    expect(rows.every((row) => row.tokenHash !== token && /^[0-9a-f]{64}$/.test(row.tokenHash))).toBe(true);
  });

  it('answers wrong password and unknown user identically and audits both (TC-AUT-002, TC-AUT-003) (TC-AUD-001)', async () => {
    const kit = await CreateAuthKit();
    const wrong = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: 'Wrong@Pass999' });
    const unknown = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: 'ghost.user', password: 'Whatever@123456' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error).toEqual(unknown.body.error);
    expect(wrong.body.error.message).toBe('Invalid username or password.');
    expect(kit.Actions().filter((action) => action === 'auth.login.failed')).toHaveLength(2);
    expect(JSON.stringify(kit.audit)).not.toContain('ghost.user');
  });

  it('verifies a real dummy hash for unknown users so timing is equalised', async () => {
    const kit = await CreateAuthKit();
    const hashes: Array<string | null | undefined> = [];
    const original = kit.hasher.Verify.bind(kit.hasher);
    kit.hasher.Verify = (password, stored) => {
      hashes.push(stored);
      return original(password, stored);
    };
    await Http(kit).post('/api/v1/auth/login').send({ username: 'ghost.user', password: 'Whatever@123456' });
    expect(hashes).toHaveLength(1);
    expect(hashes[0]).toMatch(/^pbkdf2-sha256\$1000\$/);
  });

  it('rejects a deactivated user with the same generic message (AC-AUT-001-3) (TC-AUT-029)', async () => {
    const kit = await CreateAuthKit();
    kit.db.prepare("UPDATE users SET is_active = 0 WHERE username = 'reception1'").run();
    const response = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: 'reception1', password: 'Reception@123456' });
    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe('Invalid username or password.');
  });

  it('validates the body: empty values and unknown keys are rejected (TC-AUT-005)', async () => {
    const kit = await CreateAuthKit();
    const empty = await Http(kit).post('/api/v1/auth/login').send({ username: '', password: '' });
    expect(empty.status).toBe(400);
    expect(Object.keys(empty.body.error.fieldErrors)).toEqual(
      expect.arrayContaining(['username', 'password']),
    );
    const extra = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: 'x', role: 'admin' });
    expect(extra.status).toBe(400);
  });

  it('logs out: session revoked, cookie cleared, later calls get 401, audited (TC-AUT-004)', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'reception1');
    const logout = await Authed(kit, session).post('/auth/logout').send({});
    expect(logout.status).toBe(200);
    expect((logout.headers['set-cookie'] as unknown as string[])[0]).toContain('Max-Age=0');
    const after = await Authed(kit, session).get('/auth/me');
    expect(after.status).toBe(401);
    expect(kit.Actions()).toContain('auth.logout');
    expect(kit.published.map((item) => item.name)).toContain('UserLoggedOut');
    const row = kit.db.prepare('SELECT revoke_reason AS revokeReason FROM sessions').get() as {
      revokeReason: string;
    };
    expect(row.revokeReason).toBe('logout');
  });

  it('requires the CSRF header for logout', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'reception1');
    const response = await request(kit.app)
      .post('/api/v1/auth/logout')
      .set('Cookie', session.cookie)
      .send({});
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_INVALID');
  });

  it('GET /auth/me returns user, permissions and idle timeout; /auth/csrf is stable per session', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'doctor1');
    const me = await Authed(kit, session).get('/auth/me');
    expect(me.body.data).toMatchObject({
      username: 'doctor1',
      role: 'Doctor',
      idleTimeoutSeconds: 900,
      breakGlass: null,
    });
    const csrfA = await Authed(kit, session).get('/auth/csrf');
    const csrfB = await Authed(kit, session).get('/auth/csrf');
    expect(csrfA.body.data.csrfToken).toBe(session.csrf);
    expect(csrfB.body.data.csrfToken).toBe(session.csrf);
  });

  it('caps concurrent sessions at 3 per user, revoking the oldest', async () => {
    const kit = await CreateAuthKit();
    const sessions = [];
    for (let index = 0; index < 4; index += 1) {
      kit.clock.Advance(1000);
      sessions.push(await LoginAs(kit, 'nurse1'));
    }
    expect((await Authed(kit, sessions[0]!).get('/auth/me')).status).toBe(401);
    expect((await Authed(kit, sessions[3]!).get('/auth/me')).status).toBe(200);
  });

  it('rate limits login to 5 per minute when the limiter is enabled (TC-SEC-006)', async () => {
    const kit = await CreateAuthKit({ config: { rateLimitEnabled: true } });
    const statuses: number[] = [];
    for (let index = 0; index < 6; index += 1) {
      const response = await Http(kit)
        .post('/api/v1/auth/login')
        .send({ username: 'ghost.user', password: 'x' });
      statuses.push(response.status);
    }
    expect(statuses.slice(0, 5).every((status) => status === 401)).toBe(true);
    expect(statuses[5]).toBe(429);
  });

  it('upgrades a hash with fewer iterations on the next successful login (rehash, ADR-005)', async () => {
    const kit = await CreateAuthKit({ moduleIterations: 2000 });
    expect(FindUser(kit.db, 'admin').passwordHash).toContain('$1000$');
    await LoginAs(kit, 'admin');
    expect(FindUser(kit.db, 'admin').passwordHash).toContain('$2000$');
    await LoginAs(kit, 'admin');
  });
});

describe('US-AUT-005 lockout and inactivity', () => {
  async function FailLogins(
    kit: Awaited<ReturnType<typeof CreateAuthKit>>,
    count: number,
  ): Promise<number[]> {
    const statuses: number[] = [];
    for (let index = 0; index < count; index += 1) {
      const response = await Http(kit)
        .post('/api/v1/auth/login')
        .send({ username: 'billing1', password: 'Bad@Password99' });
      statuses.push(response.status);
    }
    return statuses;
  }

  it('locks after 5 failures; the correct password is refused while locked; lockout audited (AC-AUT-005-1)', async () => {
    const kit = await CreateAuthKit();
    expect(await FailLogins(kit, 5)).toEqual([401, 401, 401, 401, 401]);
    const locked = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: 'billing1', password: 'Billing@123456' });
    // F-07: identical to the unknown-user response (no enumeration).
    const unknown = await Http(kit)
      .post('/api/v1/auth/login')
      .send({ username: 'no-such-user', password: 'Billing@123456' });
    expect(locked.status).toBe(401);
    expect(locked.body.error.code).toBe('UNAUTHENTICATED');
    expect(locked.body.error.message).toBe(unknown.body.error.message);
    expect(unknown.status).toBe(401);
    expect(kit.Actions()).toEqual(expect.arrayContaining(['auth.lockout', 'auth.login.locked']));
    expect(FindUser(kit.db, 'billing1').lockedUntil).toBe(
      new Date(Date.parse(START_TIME) + 15 * MINUTE_MS).toISOString(),
    );
  });

  it('allows login again once the lock has expired (TC-AUT-022)', async () => {
    const kit = await CreateAuthKit();
    await FailLogins(kit, 5);
    kit.clock.Advance(15 * MINUTE_MS - 1);
    expect(
      (await Http(kit).post('/api/v1/auth/login').send({ username: 'billing1', password: 'Billing@123456' }))
        .status,
    ).toBe(401);
    kit.clock.Advance(2);
    expect(
      (await Http(kit).post('/api/v1/auth/login').send({ username: 'billing1', password: 'Billing@123456' }))
        .status,
    ).toBe(200);
  });

  it('4 failures then a success resets the counter (AC-AUT-005-2) (TC-AUT-023)', async () => {
    const kit = await CreateAuthKit();
    await FailLogins(kit, 4);
    expect(FindUser(kit.db, 'billing1').failedAttempts).toBe(4);
    await LoginAs(kit, 'billing1');
    expect(FindUser(kit.db, 'billing1').failedAttempts).toBe(0);
    await FailLogins(kit, 1);
    expect(FindUser(kit.db, 'billing1').lockedUntil).toBeNull();
  });

  it('respects configured limits (3 attempts, 1 minute)', async () => {
    const kit = await CreateAuthKit({ config: { maxLoginAttempts: 3, lockoutMinutes: 1 } });
    await FailLogins(kit, 3);
    expect(
      (await Http(kit).post('/api/v1/auth/login').send({ username: 'billing1', password: 'Billing@123456' }))
        .status,
    ).toBe(401);
    kit.clock.Advance(MINUTE_MS + 1);
    expect(
      (await Http(kit).post('/api/v1/auth/login').send({ username: 'billing1', password: 'Billing@123456' }))
        .status,
    ).toBe(200);
  });

  it('ends the session after 15 minutes idle with SESSION_EXPIRED, then 401 (AC-AUT-005-3)', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'nurse1');
    kit.clock.Advance(15 * MINUTE_MS);
    const expired = await Authed(kit, session).get('/auth/me');
    expect(expired.status).toBe(401);
    expect(expired.body.error.code).toBe('SESSION_EXPIRED');
    expect(kit.Actions()).toContain('auth.session.expired');
    expect((await Authed(kit, session).get('/auth/me')).body.error.code).toBe('UNAUTHENTICATED');
  });

  it('extends the idle window while the user stays active (AC-AUT-005-4) (TC-AUT-034)', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'nurse1');
    for (let index = 0; index < 4; index += 1) {
      kit.clock.Advance(10 * MINUTE_MS);
      expect((await Authed(kit, session).get('/auth/me')).status).toBe(200);
    }
  });

  it('enforces the absolute 8 hour lifetime even for an active user', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'nurse1');
    for (let index = 0; index < 47; index += 1) {
      kit.clock.Advance(10 * MINUTE_MS);
      expect((await Authed(kit, session).get('/auth/me')).status).toBe(200);
    }
    kit.clock.Advance(10 * MINUTE_MS);
    expect((await Authed(kit, session).get('/auth/me')).body.error.code).toBe('SESSION_EXPIRED');
  });

  it('reaps idle and long-ended sessions', async () => {
    const kit = await CreateAuthKit();
    await LoginAs(kit, 'nurse1');
    const services = BuildAuthServices(kit.ctx);
    kit.clock.Advance(16 * MINUTE_MS);
    services.sessions.ReapExpired();
    const open = kit.db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE revoked_at IS NULL').get() as {
      n: number;
    };
    expect(open.n).toBe(0);
    kit.clock.Advance(25 * 60 * MINUTE_MS);
    expect(services.sessions.ReapExpired()).toBe(1);
    expect((kit.db.prepare('SELECT COUNT(*) AS n FROM sessions').get() as { n: number }).n).toBe(0);
  });
});
