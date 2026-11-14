import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PasswordHasher } from '../../../shared/crypto';
import { OpenDatabase, RunMigrations } from '../../../shared/db';
import { PasswordHistoryRepository } from '../repository/password-history-repository';
import { LoadCommonPasswords, ParseBlocklist } from '../service/common-passwords';
import { PasswordPolicyService } from '../service/password-policy-service';
import { GetLogger } from '../../../shared/logger';
import { Authed, CreateAuthKit, FindUser, Http, LoginAs } from './helpers/auth-test-kit';

const hasher = new PasswordHasher({ iterations: 1000, minIterations: 600_000, allowLowIterations: true });

function CreatePolicy(blocklist: string[] = ['qwerty123456']): PasswordPolicyService {
  const db = OpenDatabase(':memory:');
  return new PasswordPolicyService({
    minLength: 12,
    blocklist: new Set(blocklist),
    hasher,
    history: new PasswordHistoryRepository(db),
  });
}

describe('US-AUT-004 password policy (unit)', () => {
  it('accepts 12 and 128 characters, rejects 11 and 129 (boundaries, AC-AUT-004-5)', () => {
    const policy = CreatePolicy();
    expect(policy.CheckStatic('Abcdef#1234', 'someone')).toHaveLength(1);
    expect(policy.CheckStatic('Abcdef#12345', 'someone')).toEqual([]);
    expect(policy.CheckStatic(`A#${'x'.repeat(126)}`, 'someone')).toEqual([]);
    expect(policy.CheckStatic(`A#${'x'.repeat(127)}`, 'someone')).toEqual([
      'Password must be at most 128 characters long.',
    ]);
  });

  it('counts Unicode characters, not UTF-16 units, and allows any characters (no composition rules)', () => {
    const policy = CreatePolicy();
    expect(policy.CheckStatic('correct horse battery', 'u1')).toEqual([]);
    expect(policy.CheckStatic('\u{1F600}'.repeat(12), 'u1')).toEqual([]);
    expect(policy.CheckStatic('\u{1F600}'.repeat(11), 'u1')).toHaveLength(1);
  });

  it('rejects blocklisted passwords case-insensitively (AC-AUT-004-3)', () => {
    const policy = CreatePolicy();
    expect(policy.CheckStatic('QWERTY123456', 'u1')[0]).toContain('too common');
  });

  it('rejects passwords containing the username (3+ characters), case-insensitively', () => {
    const policy = CreatePolicy();
    expect(policy.CheckStatic('Admin@123456x1', 'admin')).toEqual([
      'Password must not contain your username.',
    ]);
    expect(policy.CheckStatic('Xx-Admin-Yy-1234', 'ADMIN')).toHaveLength(1);
    expect(policy.CheckStatic('Abcdef#12345', 'ab')).toEqual([]);
  });

  it('rejects the last 5 passwords including the current one, accepts the 6th-oldest', async () => {
    const db = OpenDatabase(':memory:');
    RunMigrations(db, resolve(process.cwd(), 'database', 'migrations'));
    db.prepare("INSERT INTO roles (id, name, description) VALUES ('r', 'R', 'r')").run();
    db.prepare(
      `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
       VALUES ('u1', 'user1', 'U', 'r', 'x', 't', 't', 't')`,
    ).run();
    const history = new PasswordHistoryRepository(db);
    const policy = new PasswordPolicyService({ minLength: 12, blocklist: new Set(), hasher, history });
    const passwords = [
      'Alpha#Secret101',
      'Bravo#Secret202',
      'Charlie#Secret303',
      'Delta#Secret404',
      'Echo#Secret505',
      'Foxtrot#Secret606',
    ];
    for (const [index, password] of passwords.entries()) {
      history.Add(`h${index}`, 'u1', await hasher.Hash(password), `2026-01-0${index + 1}T00:00:00.000Z`);
    }
    for (const reused of passwords.slice(1)) {
      expect(await policy.Check(reused, { username: 'user1', userId: 'u1' })).toEqual([
        'Password must differ from your last 5 passwords.',
      ]);
    }
    expect(await policy.Check(passwords[0] ?? '', { username: 'user1', userId: 'u1' })).toEqual([]);
    history.Trim('u1', 2);
    expect(history.Recent('u1', 10)).toHaveLength(2);
    db.close();
  });

  it('generates policy-compliant random temporary passwords', () => {
    const policy = CreatePolicy();
    const values = new Set(Array.from({ length: 20 }, () => policy.GenerateTemporary()));
    expect(values.size).toBe(20);
    for (const value of values) expect(policy.CheckStatic(value, 'someone')).toEqual([]);
  });
});

describe('common-password blocklist file', () => {
  it('ships at least a few hundred entries and parses comments and blanks', () => {
    const text = readFileSync(
      resolve(process.cwd(), 'src', 'modules', 'auth', 'data', 'common-passwords.txt'),
      'utf8',
    );
    const entries = ParseBlocklist(text);
    expect(entries.size).toBeGreaterThanOrEqual(300);
    expect(entries.has('qwerty123456')).toBe(true);
    expect(entries.has('password1234')).toBe(true);
    expect([...entries].some((entry) => entry.startsWith('#'))).toBe(false);
    expect([...ParseBlocklist('# c\n\n  Foo \r\nbar')]).toEqual(['foo', 'bar']);
  });

  it('falls back to a small built-in list (with a warning) when the file is missing', () => {
    const entries = LoadCommonPasswords(resolve(process.cwd(), 'does-not-exist'), GetLogger('AUT'));
    expect(entries.has('password1234')).toBe(true);
    expect(entries.size).toBeLessThan(20);
  });
});

describe('POST /auth/change-password', () => {
  const NEW_PASSWORD = 'Clinic#Secure2026';

  it('changes the password, revokes other sessions, keeps the current one, audits (AC-AUT-004-1, TC-AUT-016)', async () => {
    const kit = await CreateAuthKit();
    const current = await LoginAs(kit, 'nurse1');
    const other = await LoginAs(kit, 'nurse1');
    const response = await Authed(kit, current)
      .post('/auth/change-password')
      .send({ currentPassword: 'Nurse@123456', newPassword: NEW_PASSWORD });
    expect(response.status).toBe(200);
    expect((await Authed(kit, current).get('/auth/me')).status).toBe(200);
    expect((await Authed(kit, other).get('/auth/me')).status).toBe(401);
    expect(
      (await Http(kit).post('/api/v1/auth/login').send({ username: 'nurse1', password: 'Nurse@123456' }))
        .status,
    ).toBe(401);
    expect(
      (await Http(kit).post('/api/v1/auth/login').send({ username: 'nurse1', password: NEW_PASSWORD }))
        .status,
    ).toBe(200);
    const entry = kit.audit.find((item) => item.event.action === 'auth.password.changed');
    expect(entry?.hasDb).toBe(true);
    expect(JSON.stringify(kit.audit)).not.toContain(NEW_PASSWORD);
  });

  it('rejects a wrong current password, counts it as a failed attempt and can lock (AC-AUT-004-4, TC-AUT-019)', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'nurse1');
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const response = await Authed(kit, session)
        .post('/auth/change-password')
        .send({ currentPassword: 'Wrong@Pass999', newPassword: NEW_PASSWORD });
      expect(response.status).toBe(400);
      expect(response.body.error.fieldErrors.currentPassword).toEqual(['Current password is incorrect.']);
      expect(FindUser(kit.db, 'nurse1').failedAttempts).toBe(attempt);
    }
    await Authed(kit, session)
      .post('/auth/change-password')
      .send({ currentPassword: 'Wrong@Pass999', newPassword: NEW_PASSWORD });
    expect(FindUser(kit.db, 'nurse1').lockedUntil).not.toBeNull();
    expect((await Authed(kit, session).get('/auth/me')).status).toBe(401);
    expect(kit.Actions()).toEqual(expect.arrayContaining(['auth.password.change_failed', 'auth.lockout']));
  });

  it('rejects weak, short, too-long, common, username-containing and reused passwords with PASSWORD_POLICY (TC-AUT-017)', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'admin');
    const Attempt = (newPassword: string) =>
      Authed(kit, session)
        .post('/auth/change-password')
        .send({ currentPassword: 'Admin@123456', newPassword });
    for (const weak of [
      'password',
      'Password1',
      '12345678',
      'qwerty123456',
      'admin',
      'Admin@123456x1',
      'Admin@123456',
    ]) {
      const response = await Attempt(weak);
      expect(response.status, weak).toBe(400);
      expect(response.body.error.code).toBe('PASSWORD_POLICY');
      expect(response.body.error.fieldErrors.newPassword.length).toBeGreaterThan(0);
    }
    expect((await Attempt('x'.repeat(129))).status).toBe(400);
    expect(kit.Actions()).toContain('auth.password.change_rejected');
  });

  it('accepts 12 and 128 characters (TC-AUT-018)', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'admin');
    const first = await Authed(kit, session)
      .post('/auth/change-password')
      .send({ currentPassword: 'Admin@123456', newPassword: 'Abcdef#12345' });
    expect(first.status).toBe(200);
    const long = `Zz#${'k'.repeat(125)}`;
    const second = await Authed(kit, session)
      .post('/auth/change-password')
      .send({ currentPassword: 'Abcdef#12345', newPassword: long });
    expect(second.status).toBe(200);
  });

  it('blocks reuse of the previous password after a change', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'nurse1');
    await Authed(kit, session)
      .post('/auth/change-password')
      .send({ currentPassword: 'Nurse@123456', newPassword: NEW_PASSWORD });
    const back = await Authed(kit, session)
      .post('/auth/change-password')
      .send({ currentPassword: NEW_PASSWORD, newPassword: 'Nurse@123456' });
    expect(back.status).toBe(400);
    expect(back.body.error.message).toContain('last 5');
  });

  it('validates the body strictly', async () => {
    const kit = await CreateAuthKit();
    const session = await LoginAs(kit, 'admin');
    expect(
      (await Authed(kit, session).post('/auth/change-password').send({ currentPassword: 'x' })).status,
    ).toBe(400);
    expect(
      (
        await Authed(kit, session)
          .post('/auth/change-password')
          .send({ currentPassword: 'x', newPassword: 'y', extra: 1 })
      ).status,
    ).toBe(400);
  });
});
