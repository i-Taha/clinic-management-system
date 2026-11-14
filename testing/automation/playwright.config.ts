import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { DataProvider } from './src/data/DataProvider';

const environment = DataProvider.Instance().GetEnvironment();
const appRoot = resolve(__dirname, '..', '..');
const baseUrl = process.env.UI_BASE_URL ?? environment.baseUrl;
const port = new URL(baseUrl).port;
const isCi = Boolean(process.env.CI);

// Isolated data directory: the app (SQLite DB, keys, logs) never touches the real data/ folder.
const isolatedDataDir = process.env.UI_DATA_DIR ?? mkdtempSync(join(tmpdir(), 'clinic-ui-test-'));

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  timeout: environment.timeouts.navigationMs * 2,
  expect: { timeout: environment.timeouts.expectMs },
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? environment.retries.ci : environment.retries.local,
  workers: environment.workers,
  reporter: [
    ['list'],
    ['html', { outputFolder: './playwright-report', open: 'never' }],
    ['junit', { outputFile: './test-results/junit.xml' }],
  ],
  use: {
    baseURL: baseUrl,
    actionTimeout: environment.timeouts.actionMs,
    navigationTimeout: environment.timeouts.navigationMs,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.UI_BASE_URL
    ? undefined
    : {
        command: 'node dist/server/launcher.cjs --no-open',
        cwd: appRoot,
        url: `${baseUrl}${environment.healthPath}`,
        reuseExistingServer: false,
        timeout: 60_000,
        env: {
          NODE_ENV: 'test',
          PORT: port,
          DATA_DIR: isolatedDataDir,
          OPEN_BROWSER: 'false',
          RATE_LIMIT_ENABLED: 'false',
          LOG_LEVEL: 'warn',
        },
      },
});
