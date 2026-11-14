import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { FullConfig } from '@playwright/test';
import { DataProvider } from '../data/DataProvider';

const appRoot = resolve(__dirname, '..', '..', '..', '..');
let launcher: ChildProcess | undefined;

function BuildEnv(dataDir: string, port: string): NodeJS.ProcessEnv {
  const env = DataProvider.Instance().GetData().appEnv as Record<string, string>;
  return {
    ...process.env,
    ...env,
    NODE_ENV: 'test',
    PORT: port,
    DATA_DIR: dataDir,
    BACKUP_DIR: join(dataDir, 'backups'),
    OPEN_BROWSER: 'false',
  };
}

function RunNpmScript(script: string, env: NodeJS.ProcessEnv): void {
  const result = spawnSync(`npm run ${script}`, { cwd: appRoot, env, shell: true, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`npm run ${script} failed (${result.status}): ${result.stdout}\n${result.stderr}`);
  }
}

async function WaitForHealth(url: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      /* server not up yet: poll again */
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`Application did not become healthy at ${url}`);
}

/** Migrates + seeds an isolated DATA_DIR, then starts the built launcher against it. */
export default async function GlobalSetup(config: FullConfig): Promise<() => Promise<void>> {
  const dataDir = process.env.UI_DATA_DIR;
  if (!dataDir) throw new Error('UI_DATA_DIR is not set by playwright.config.ts');
  mkdirSync(join(dataDir, 'backups'), { recursive: true });
  const environment = DataProvider.Instance().GetEnvironment();
  const baseUrl = config.projects[0]?.use.baseURL ?? environment.baseUrl;
  const env = BuildEnv(dataDir, new URL(baseUrl).port);

  RunNpmScript('migrate', env);
  RunNpmScript('seed', env);

  launcher = spawn(process.execPath, ['dist/server/launcher.cjs', '--no-open'], {
    cwd: appRoot,
    env,
    stdio: 'ignore',
    windowsHide: true,
  });
  await WaitForHealth(`${baseUrl}${environment.healthPath}`, 60_000);

  return async () => {
    if (!launcher?.pid) return;
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(launcher.pid), '/T', '/F']);
    else launcher.kill('SIGTERM');
  };
}
