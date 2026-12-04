import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test, expect } from '@playwright/test';
import { DataProvider, TestDataError } from '../../src/data/DataProvider';

const data = DataProvider.Instance();
const automationRoot = resolve(__dirname, '..', '..');
const sourceFile = join(automationRoot, 'testdata', 'data.json');

function SourceFiles(folder: string): string[] {
  const directory = join(automationRoot, folder);
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts'))
    .map((name) => join(directory, name));
}

test.describe('Test data provider and data hygiene @data @FR-TS-007 @regression', () => {
  test('TC-TS-016 the provider loads data.json and returns typed values', async () => {
    const environment = data.GetEnvironment();
    expect(typeof environment.baseUrl).toBe('string');
    expect(environment.timeouts.expectMs).toBeGreaterThan(0);
    expect(data.GetUserKeys().sort()).toEqual(['admin', 'billingClerk', 'doctor', 'nurse', 'pharmacist', 'receptionist']);
    expect(data.GetUser('admin').username.length).toBeGreaterThan(0);
    expect(data.Get<number>('passwordPolicy.minLength')).toBe(12);
    expect(data.ResolveDate(0)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('TC-TS-017 an invalid or incomplete data file fails fast and the error names the failing path', async ({}, testInfo) => {
    const raw = JSON.parse(readFileSync(sourceFile, 'utf8')) as Record<string, Record<string, unknown>>;
    mkdirSync(testInfo.outputDir, { recursive: true });
    const missingBase = join(testInfo.outputDir, 'missing-baseurl.json');
    const { baseUrl: removed, ...environmentWithoutBase } = raw.environment as Record<string, unknown>;
    void removed;
    writeFileSync(missingBase, JSON.stringify({ ...raw, environment: environmentWithoutBase }));
    expect(() => DataProvider.LoadFrom(missingBase)).toThrow(/environment\.baseUrl/);

    const brokenJson = join(testInfo.outputDir, 'broken.json');
    writeFileSync(brokenJson, '{ "schemaVersion": ');
    expect(() => DataProvider.LoadFrom(brokenJson)).toThrow(TestDataError);
    expect(() => DataProvider.LoadFrom(brokenJson)).toThrow(/not valid JSON/);

    expect(() => DataProvider.LoadFrom(join(testInfo.outputDir, 'does-not-exist.json'))).toThrow(/Cannot read test data file/);
    expect(() => data.Get('users.nobody.password')).toThrow(/users\.nobody\.password/);
  });

  test('TC-TS-018 no value of the sensitive data.json sections is hard-coded in specs, page objects, components or fixtures', async () => {
    const sensitive: string[] = [];
    for (const key of data.GetUserKeys()) {
      const user = data.GetUser(key);
      sensitive.push(user.username, user.password, user.displayName);
    }
    sensitive.push(data.Get<string>('invalidCredentials.wrongPassword'), data.Get<string>('settingsFlow.clinicName'));
    for (const patient of data.GetData().patients.valid) sensitive.push(patient.lastName, patient.phone, String((patient as { email?: string }).email ?? ''));
    // Usernames equal the role keys (signInAs('doctor')); a role key is a lookup key, not test data.
    const literals = sensitive.filter((value) => value.length >= 5 && !(data.GetUserKeys() as string[]).includes(value));
    const offenders: string[] = [];
    for (const folder of ['tests', 'src/pages', 'src/components', 'src/fixtures', 'src/utils']) {
      for (const file of SourceFiles(folder)) {
        const text = readFileSync(file, 'utf8');
        for (const value of literals) {
          const quoted = [`'${value}'`, `"${value}"`, `\`${value}\``];
          if (quoted.some((candidate) => text.includes(candidate))) offenders.push(`${file}: ${value}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  test('TC-TS-026 the base URL comes only from data.json: no literal host or port in specs, pages, API helpers or the config', async () => {
    const offenders: string[] = [];
    const files = [
      ...['tests', 'src'].flatMap((folder) => SourceFiles(folder)),
      join(automationRoot, 'playwright.config.ts'),
    ].filter((file) => file !== __filename);
    const port = new URL(data.GetEnvironment().baseUrl).port;
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      const code = text.replace(/\/\/.*$/gm, '');
      if (['127.0.0.1', 'localhost', `:${port}`].some((literal) => code.includes(literal))) offenders.push(file);
    }
    expect(offenders).toEqual([]);
    const config = readFileSync(join(automationRoot, 'playwright.config.ts'), 'utf8');
    expect(config).toContain('GetEnvironment()');
    expect(config).toContain('environment.baseUrl');
  });
});
