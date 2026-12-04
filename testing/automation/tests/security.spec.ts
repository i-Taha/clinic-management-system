import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { connect } from 'node:net';
import { join } from 'node:path';
import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { RawHttp } from '../src/api/raw-http';
import { PatientDetailPage } from '../src/pages/PatientDetailPage';

const data = DataProvider.Instance();

interface SecurityChecks {
  errorLeakPatterns: string[];
  requiredHeaders: Record<string, string>;
  forbiddenHeaders: string[];
  malformedPatientId: string;
  unknownId: string;
  sessionCookieName: string;
  fixedSessionValue: string;
  xssFlag: string;
  lanProbeTimeoutMs: number;
  logsFolder: string;
}
const checks = data.Get<SecurityChecks>('securityChecks');
const api = RawHttp.ApiBase();
const sqli = data.Get<string[]>('securityPayloads.sqli');
const xss = data.Get<string[]>('securityPayloads.xss');

function ExpectNoLeak(text: string): void {
  for (const pattern of checks.errorLeakPatterns) expect(text, `response leaks /${pattern}/`).not.toMatch(new RegExp(pattern, 'i'));
}

test.describe('Security checks against the running application @sec @G-06 @G-16', () => {
  test('TC-SEC-001 SQL injection payloads in search, login and create inputs never reach SQL and never return extra data @regression @sec', async ({
    clinicApi,
    data: testData,
  }) => {
    const known = await clinicApi.CreatePatient(0);
    const session = await RawHttp.LoginAs(testData.GetUser('receptionist'));
    const ItemsOf = (text: string): unknown[] => {
      const body = JSON.parse(text) as { data?: { items?: unknown[] } | unknown[] };
      return Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
    };
    try {
      // Positive control: the same extraction finds a real patient, so an empty result below is meaningful.
      const control = await session.context.get(`${api}/patients?q=${encodeURIComponent(known.lastName)}`);
      expect(ItemsOf(await control.text()).length).toBeGreaterThan(0);
      for (const payload of sqli) {
        const search = await session.context.get(`${api}/patients?q=${encodeURIComponent(payload)}`);
        const text = await search.text();
        expect([200, 400]).toContain(search.status());
        ExpectNoLeak(text);
        if (search.status() === 200) expect(ItemsOf(text), `payload ${payload} must not widen the result`).toHaveLength(0);
        const create = await session.context.post(`${api}/patients`, {
          headers: { 'X-CSRF-Token': session.csrfToken },
          data: { firstName: payload, lastName: payload, birthDate: '1990-01-01', sex: 'M', phone: '555-010-0000' },
        });
        expect([400, 422]).toContain(create.status());
        ExpectNoLeak(await create.text());
      }
      // The table survived the "DROP TABLE" payload.
      const after = await session.context.get(`${api}/patients?q=${encodeURIComponent(data.Get<string>('patients.valid.0.lastName').slice(0, 3))}`);
      expect(after.status()).toBe(200);
    } finally {
      await RawHttp.Close(session);
    }
    const anonymous = await RawHttp.Anonymous();
    for (const payload of sqli) {
      const login = await anonymous.post(`${api}/auth/login`, { data: { username: payload, password: payload } });
      expect(login.status()).toBe(401);
      ExpectNoLeak(await login.text());
    }
    await anonymous.dispose();
  });

  test('TC-SEC-002 stored XSS payloads in the patient address and an allergy reaction are shown as text and never run @regression @sec', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    for (const [index, payload] of xss.entries()) {
      const patient = await clinicApi.CreatePatient(0, { address: payload });
      await clinicApi.AddAllergy(patient.id, `Substance${index}`, payload, 'mild');
      await signInAs('doctor');
      const detail = new PatientDetailPage(page);
      await detail.OpenById(patient.id);
      await detail.ExpectPatient(patient.lastName, patient.firstName);
      await detail.ExpectDemographic('Address', payload);
      await detail.OpenTab('Allergies & Conditions');
      await expect(page.getByRole('main').getByText(payload).first()).toBeVisible();
      expect(await page.evaluate((flag) => (window as unknown as Record<string, unknown>)[flag], checks.xssFlag)).toBeUndefined();
      await page.context().clearCookies();
    }
  });

  test('TC-SEC-003 a state-changing request without or with a wrong CSRF token is refused (403) @regression @sec', async ({ data: testData }) => {
    const session = await RawHttp.LoginAs(testData.GetUser('receptionist'));
    try {
      const body = { firstName: 'Csrf', lastName: 'Probe', birthDate: '1990-01-01', sex: 'M', phone: '555-010-0000' };
      const missing = await session.context.post(`${api}/patients`, { data: body });
      expect(missing.status()).toBe(403);
      const wrong = await session.context.post(`${api}/patients`, { data: body, headers: { 'X-CSRF-Token': `${session.csrfToken}x` } });
      expect(wrong.status()).toBe(403);
    } finally {
      await RawHttp.Close(session);
    }
  });

  test('TC-SEC-004 security headers are present on the API and on the UI shell @regression @sec', async ({ data: testData }) => {
    const anonymous = await RawHttp.Anonymous();
    for (const path of [testData.GetEnvironment().healthPath, '/']) {
      const headers = (await anonymous.get(path)).headers();
      for (const [name, fragment] of Object.entries(checks.requiredHeaders)) {
        expect(headers[name], `${path} header ${name}`).toContain(fragment);
      }
      for (const name of checks.forbiddenHeaders) expect(headers[name], `${path} must not send ${name}`).toBeUndefined();
      expect(`${headers['x-frame-options'] ?? ''}${headers['content-security-policy'] ?? ''}`).toMatch(/frame-ancestors|DENY|SAMEORIGIN/i);
    }
    await anonymous.dispose();
  });

  test('TC-SEC-005 the session cookie is HttpOnly and SameSite=Strict @regression @sec', async ({ data: testData }) => {
    const session = await RawHttp.LoginAs(testData.GetUser('doctor'));
    try {
      expect(session.setCookie).toContain(`${checks.sessionCookieName}=`);
      expect(session.setCookie).toMatch(/HttpOnly/i);
      expect(session.setCookie).toMatch(/SameSite=Strict/i);
    } finally {
      await RawHttp.Close(session);
    }
  });

  test('TC-SEC-007 the server answers on loopback but refuses connections on the machine LAN address @regression @sec @G-16', async () => {
    const port = Number(new URL(RawHttp.BaseUrl()).port);
    const lan = Object.values(networkInterfaces())
      .flat()
      .find((entry) => entry && entry.family === 'IPv4' && !entry.internal)?.address;
    const Try = (host: string): Promise<'connected' | 'refused'> =>
      new Promise((resolve) => {
        const socket = connect({ host, port, timeout: checks.lanProbeTimeoutMs });
        socket.once('connect', () => { socket.destroy(); resolve('connected'); });
        socket.once('error', () => resolve('refused'));
        socket.once('timeout', () => { socket.destroy(); resolve('refused'); });
      });
    expect(await Try(new URL(RawHttp.BaseUrl()).hostname)).toBe('connected');
    test.skip(lan === undefined, 'This machine has no non-loopback IPv4 address, so the LAN half of the check cannot run');
    expect(await Try(lan ?? '')).toBe('refused');
  });

  test('TC-SEC-008 no passwords, CSRF or session tokens are written to the application log files @regression @sec @G-06', async ({ data: testData }) => {
    const wrong = await RawHttp.Anonymous();
    await wrong.post(`${api}/auth/login`, { data: { username: testData.GetUser('doctor').username, password: testData.Get<string>('invalidCredentials.wrongPassword') } });
    await wrong.dispose();
    const session = await RawHttp.LoginAs(testData.GetUser('nurse'));
    const secrets = [
      ...testData.GetUserKeys().map((key) => testData.GetUser(key).password),
      testData.Get<string>('invalidCredentials.wrongPassword'),
      session.csrfToken,
    ];
    await RawHttp.Close(session);
    const logsDir = join(process.env.UI_DATA_DIR ?? '', checks.logsFolder);
    const files = existsSync(logsDir) ? readdirSync(logsDir) : [];
    test.info().annotations.push({ type: 'log-files-scanned', description: String(files.length) });
    expect(files.length, 'at least one log file must exist and be scanned (R2-09)').toBeGreaterThan(0);
    for (const file of files) {
      const content = readFileSync(join(logsDir, file), 'utf8');
      for (const secret of secrets) expect(content, `${file} contains a secret`).not.toContain(secret);
    }
  });

  test('TC-SEC-010 error responses carry no stack trace, file path or SQL text @regression @sec @G-06', async ({ data: testData }) => {
    const session = await RawHttp.LoginAs(testData.GetUser('admin'));
    try {
      const responses = [
        await session.context.get(`${api}/patients/${checks.malformedPatientId}`),
        await session.context.get(`${api}/patients/${checks.unknownId}`),
        await session.context.get(`${api}/no-such-endpoint`),
        await session.context.post(`${api}/users`, {
          headers: { 'X-CSRF-Token': session.csrfToken, 'Content-Type': 'application/json' },
          data: '{"broken":',
        }),
      ];
      for (const response of responses) {
        expect(response.status()).toBeGreaterThanOrEqual(400);
        expect(response.status()).toBeLessThan(500);
        ExpectNoLeak(await response.text());
      }
      // The unknown-id answer is a normal JSON error that carries the correlation id (meta.requestId) and a plain message.
      const unknown = (await responses[1]?.json()) as { error?: { message?: string }; meta?: { requestId?: string } };
      expect(unknown.meta?.requestId, 'error responses carry a correlation id').toBeTruthy();
      expect(unknown.error?.message).toBeTruthy();
    } finally {
      await RawHttp.Close(session);
    }
  });

  test('TC-SEC-011 changing ids in URLs cannot reach clinical data outside the role: 403 or 404, never the record @regression @sec', async ({ clinicApi, data: testData }) => {
    const { visitId, patient } = await clinicApi.OpenVisit(0);
    for (const role of ['receptionist', 'billingClerk', 'pharmacist'] as const) {
      const session = await RawHttp.LoginAs(testData.GetUser(role));
      try {
        for (const path of [`/visits/${visitId}`, `/visits/${checks.unknownId}`, `/visits/${visitId}/notes`]) {
          const response = await session.context.get(`${api}${path}`);
          expect([403, 404], `${role} GET ${path}`).toContain(response.status());
          expect(await response.text()).not.toContain(patient.lastName);
        }
      } finally {
        await RawHttp.Close(session);
      }
    }
  });

  test('TC-SEC-012 a new session id is issued at every login and a pre-set cookie is never adopted @regression @sec', async ({ data: testData }) => {
    const first = await RawHttp.LoginAs(testData.GetUser('doctor'));
    const second = await RawHttp.LoginAs(testData.GetUser('doctor'), { Cookie: `${checks.sessionCookieName}=${checks.fixedSessionValue}` });
    try {
      const ValueOf = (header: string): string => new RegExp(`${checks.sessionCookieName}=([^;]+)`).exec(header)?.[1] ?? '';
      expect(ValueOf(first.setCookie)).not.toBe('');
      expect(ValueOf(second.setCookie)).not.toBe('');
      expect(ValueOf(second.setCookie)).not.toBe(ValueOf(first.setCookie));
      expect(ValueOf(second.setCookie)).not.toBe(checks.fixedSessionValue);
    } finally {
      await RawHttp.Close(first);
      await RawHttp.Close(second);
    }
  });
});
