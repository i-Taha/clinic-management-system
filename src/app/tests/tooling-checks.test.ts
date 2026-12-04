// Tooling and deployment checks (lint naming rules, dependency rules, CI and hook wiring, start/setup scripts, deployment guide).
// Test cases: TC-TS-001/002/003/005/011/012/019/020/022/024, TC-ISO-005, TC-SEC-013, TC-DEP-001/002/003/004.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { afterAll, describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const depcruiseBin = join(root, 'node_modules', 'dependency-cruiser', 'bin', 'dependency-cruiser.mjs');
const Read = (relative: string): string => readFileSync(join(root, relative), 'utf8');

const lintFixtures = {
  snake: 'export function Run(): number {\n  const bad_name = 1;\n  return bad_name;\n}\n',
  camelFunction: 'export function runThing(): number {\n  return 1;\n}\n',
  pascalVariable: 'export function Run(): number {\n  const BadName = 1;\n  return BadName;\n}\n',
  compliant: 'export function Run(): number {\n  const goodName = 1;\n  return goodName;\n}\n',
};

describe('lint naming rules (constitution Article 5)', () => {
  const written: string[] = [];
  const suffix = `${process.pid}-${Date.now()}`;

  async function Lint(key: keyof typeof lintFixtures): Promise<{ errors: number; rules: string[] }> {
    const file = join(root, 'src', 'app', `lint-fixture-${key}-${suffix}.ts`);
    writeFileSync(file, lintFixtures[key]);
    written.push(file);
    const eslint = new ESLint({ cwd: root });
    const [result] = await eslint.lintFiles([file]);
    const messages = result?.messages ?? [];
    return { errors: result?.errorCount ?? -1, rules: messages.map((message) => message.ruleId ?? 'parse-error') };
  }

  afterAll(() => {
    for (const file of written) rmSync(file, { force: true });
  });

  it('TC-TS-001 fails on a snake_case variable', async () => {
    const result = await Lint('snake');
    expect(result.errors).toBeGreaterThan(0);
    expect(result.rules).toContain('@typescript-eslint/naming-convention');
  }, 60_000);

  it('TC-TS-002 fails on a camelCase function name (functions must be PascalCase)', async () => {
    const result = await Lint('camelFunction');
    expect(result.rules).toContain('@typescript-eslint/naming-convention');
  }, 60_000);

  it('TC-TS-019 fails on a PascalCase local variable name', async () => {
    const result = await Lint('pascalVariable');
    expect(result.rules).toContain('@typescript-eslint/naming-convention');
  }, 60_000);

  it('TC-TS-003 passes on compliant code', async () => {
    const result = await Lint('compliant');
    expect(result.errors).toBe(0);
  }, 60_000);
});

describe('dependency rules (dependency-cruiser)', () => {
  const temps: string[] = [];

  function Cruise(files: Record<string, string>): { names: string[]; errors: number } {
    const dir = mkdtempSync(join(tmpdir(), 'clinic-depcruise-'));
    temps.push(dir);
    writeFileSync(join(dir, 'tsconfig.json'), '{ "compilerOptions": { "module": "esnext", "moduleResolution": "bundler" } }');
    for (const [relative, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, relative)), { recursive: true });
      writeFileSync(join(dir, relative), content);
    }
    return RunCruise(dir, ['src']);
  }

  function RunCruise(cwd: string, targets: string[]): { names: string[]; errors: number } {
    const result = spawnSync(
      process.execPath,
      [depcruiseBin, '--config', join(root, '.dependency-cruiser.cjs'), '--output-type', 'json', ...targets],
      { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    const parsed = JSON.parse(result.stdout) as { summary: { error: number; violations: { rule: { name: string } }[] } };
    return { names: parsed.summary.violations.map((violation) => violation.rule.name), errors: parsed.summary.error };
  }

  afterAll(() => {
    for (const dir of temps) rmSync(dir, { recursive: true, force: true });
  });

  it('TC-TS-005 importing another module internals is reported as a rule violation', () => {
    const result = Cruise({
      'src/modules/alpha/index.ts': "import { Secret } from '../beta/internal';\nexport const Use = Secret;\n",
      'src/modules/beta/index.ts': "export { Secret } from './internal';\n",
      'src/modules/beta/internal.ts': 'export const Secret = 1;\n',
    });
    expect(result.names).toContain('modules-only-via-public-interface');
    expect(result.errors).toBeGreaterThan(0);
  }, 60_000);

  it('TC-TS-005 importing another module only through its index.ts is accepted', () => {
    const result = Cruise({
      'src/modules/alpha/index.ts': "import { Open } from '../beta/index';\nexport const Use = Open;\n",
      'src/modules/beta/index.ts': 'export const Open = 1;\n',
    });
    expect(result.names).toEqual([]);
    expect(result.errors).toBe(0);
  }, 60_000);

  it('TC-TS-022 a circular dependency between two modules fails the dependency check', () => {
    const result = Cruise({
      'src/modules/alpha/index.ts': "import { Beta } from '../beta/index';\nexport const Alpha = Beta;\n",
      'src/modules/beta/index.ts': "import { Alpha } from '../alpha/index';\nexport const Beta = Alpha;\n",
    });
    expect(result.names).toContain('no-circular');
    expect(result.errors).toBeGreaterThan(0);
  }, 60_000);

  it('TC-ISO-005 the real source tree has no circular dependency and no rule violation', () => {
    const result = RunCruise(root, ['src', 'database']);
    expect(result.names.filter((name) => name === 'no-circular')).toEqual([]);
    expect(result.names).toEqual([]);
  }, 120_000);
});

describe('CI workflow and pre-commit hook wiring (static content checks)', () => {
  const ci = Read('.github/workflows/ci.yml');
  const stepNames = [...ci.matchAll(/^\s+- name: (.+)$/gm)].map((match) => match[1] ?? '');
  const runLines = [...ci.matchAll(/^\s+run: (.+)$/gm)].map((match) => (match[1] ?? '').trim());

  it('TC-TS-011 the CI job runs lint, type check, dependency rules, tests, build, audit and secret scan', () => {
    for (const command of ['npm run lint', 'npm run typecheck', 'npm run deps:check', 'npm test', 'npm run build']) {
      expect(runLines, command).toContain(command);
    }
    expect(runLines.some((line) => line.startsWith('npm audit'))).toBe(true);
    expect(ci).toContain('gitleaks/gitleaks-action');
  });

  it('TC-TS-024 lint is the first quality step, runs before build and artifact upload, and nothing is deployed', () => {
    const lint = runLines.indexOf('npm run lint');
    expect(lint).toBeGreaterThanOrEqual(0);
    expect(lint).toBeLessThan(runLines.indexOf('npm run build'));
    expect(lint).toBeLessThan(runLines.indexOf('npm test'));
    expect(ci).not.toMatch(/continue-on-error:\s*true/);
    expect(stepNames.some((name) => /deploy|publish|release/i.test(name))).toBe(false);
  });

  it('TC-SEC-013 the CI audit step fails on high or critical production vulnerabilities (G-18)', () => {
    expect(runLines).toContain('npm audit --omit=dev --audit-level=high');
  });

  it('TC-TS-012 the CI secret scan (gitleaks) is wired in; the planted-secret run itself needs gitleaks (not installed here)', () => {
    expect(ci).toMatch(/uses: gitleaks\/gitleaks-action@v\d/);
    expect(ci).not.toMatch(/gitleaks[\s\S]{0,200}continue-on-error/);
  });

  it('TC-TS-020 the pre-commit hook runs lint, typecheck, dependency rules and a blocking secret scan', () => {
    const hook = Read('.githooks/pre-commit');
    expect(hook).toContain('npm run -s lint || exit 1');
    expect(hook).toContain('npm run -s typecheck || exit 1');
    expect(hook).toContain('npm run -s deps:check || exit 1');
    expect(hook).toContain('gitleaks protect --staged --no-banner || exit 1');
  });
});

describe('deployment scripts and guide (static content checks)', () => {
  it('TC-DEP-001 setup-clinic.bat checks Node, installs, builds, migrates and seeds', () => {
    const script = Read('scripts/setup-clinic.bat');
    expect(script).toMatch(/npm ci|npm install/);
    expect(script).toContain('npm run build');
    expect(script).toContain('migrate.cjs');
    expect(script).toContain('npm run seed');
    expect(script).toMatch(/Node\.js 20 or newer/);
  });

  it('TC-DEP-002 start-clinic.bat starts the launcher (which opens the browser) and fails clearly when not built', () => {
    const script = Read('scripts/start-clinic.bat');
    expect(script).toContain('dist\\server\\launcher.cjs');
    expect(script).not.toContain('--no-open');
    expect(script).toMatch(/if not exist "dist\\server\\launcher\.cjs"/);
  });

  const guide = Read('docs/local-deployment-guide.md');

  // BUG-008 (fixed 2026-12-04): the guide named `db:migrate` / `db:seed` and two scripts that did not exist.
  it('TC-DEP-004 BUG-008 every npm script named in the deployment guide exists', () => {
    const scripts = (JSON.parse(Read('package.json')) as { scripts: Record<string, string> }).scripts;
    const named = [...guide.matchAll(/^npm run ([\w:-]+)/gm)].map((match) => match[1] ?? '');
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((name) => !(name in scripts))).toEqual([]);
  });

  it('TC-DEP-004 BUG-008 every script file named in the guide exists and the guide no longer says PLANNED', () => {
    const batFiles = [...guide.matchAll(/scripts\\([\w-]+\.bat)/g)].map((match) => match[1] ?? '');
    expect(batFiles.length).toBeGreaterThan(0);
    expect([...new Set(batFiles.filter((file) => !existsSync(join(root, 'scripts', file))))]).toEqual([]);
    expect(existsSync(join(root, 'START-CLINIC-DEMO.bat'))).toBe(true);
    expect(guide).not.toMatch(/PLANNED/);
  });

  it('TC-DEP-003 backup-clinic.bat asks for the admin login and passphrase and calls the documented backup API without storing them', () => {
    const wrapper = Read('scripts/backup-clinic.bat');
    const script = Read('scripts/backup-clinic.ps1');
    expect(wrapper).toContain('backup-clinic.ps1');
    expect(script).toContain('Read-Host');
    expect(script).toContain('-AsSecureString');
    expect(script).toContain('/api/v1/auth/login');
    expect(script).toContain('/api/v1/backups');
    expect(script).toContain('X-CSRF-Token');
    expect(script).toMatch(/12 characters/);
    expect(script).not.toMatch(/Set-Content|Out-File|Add-Content|>>?\s*\S+\.(txt|log|json)/);
    expect(Read('docs/backup-restore-guide.md')).toContain('scripts\\backup-clinic.bat');
  });

  it('TC-DEP-004 run-load-tests.bat checks Java and JMeter and forwards its arguments to the PowerShell runner', () => {
    const wrapper = Read('scripts/run-load-tests.bat');
    expect(wrapper).toContain('where java');
    expect(wrapper).toMatch(/JMeter was not found/);
    expect(wrapper).toContain('testing\\performance\\run-load-tests.ps1');
    expect(wrapper).toContain('%*');
    expect(existsSync(join(root, 'testing', 'performance', 'run-load-tests.ps1'))).toBe(true);
  });
});
