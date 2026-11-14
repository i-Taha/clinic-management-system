import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { DataProvider } from './src/data/DataProvider';

const environment = DataProvider.Instance().GetEnvironment();
const baseUrl = process.env.UI_BASE_URL ?? environment.baseUrl;
const isCi = Boolean(process.env.CI);

// Isolated data directory: the app (SQLite DB, keys, logs) never touches the real data/ folder.
const isolatedDataDir = process.env.UI_DATA_DIR ?? mkdtempSync(join(tmpdir(), 'clinic-ui-test-'));
process.env.UI_DATA_DIR = isolatedDataDir;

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
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /settings-modules\.spec\.ts/ },
    // Disabling a module affects every signed-in user, so this spec runs alone after the main project.
    {
      name: 'disruptive',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /settings-modules\.spec\.ts/,
      dependencies: ['chromium'],
    },
  ],
  // The app is migrated, seeded and started by globalSetup (src/setup/global-setup.ts) on the isolated DATA_DIR.
  globalSetup: process.env.UI_BASE_URL ? undefined : './src/setup/global-setup.ts',
});
