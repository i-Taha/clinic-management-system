import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { appConfigSchema, MIN_PRODUCTION_PBKDF2_ITERATIONS, type AppConfig } from './config-schema';
import { ReadEnvFile } from './env-file';

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

export interface LoadConfigOptions {
  /** Application root folder (where package.json, database/, dist/ live). */
  appRoot: string;
  /** Environment variables (defaults to process.env). */
  env?: Record<string, string | undefined>;
  /** Explicit overrides (highest priority; used by tests). */
  overrides?: Partial<AppConfig>;
  /** Skip reading the .env file (tests). */
  skipEnvFile?: boolean;
  appVersion?: string;
}

function ToInt(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : Number.NaN;
}

function ToBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

/**
 * Loads configuration: defaults -> .env file -> environment variables -> explicit overrides.
 * Validates with Zod and refuses to start on invalid values (architecture 3.3 step 1).
 */
export function LoadConfig(options: LoadConfigOptions): AppConfig {
  const appRoot = resolve(options.appRoot);
  const fileValues = options.skipEnvFile ? {} : ReadEnvFile(join(appRoot, '.env'));
  const merged: Record<string, string | undefined> = { ...fileValues, ...(options.env ?? process.env) };

  const nodeEnv = (merged.NODE_ENV ?? 'production') as AppConfig['nodeEnv'];
  const dataDir = resolve(appRoot, merged.DATA_DIR ?? 'data');
  const defaultIterations = nodeEnv === 'test' ? 1000 : MIN_PRODUCTION_PBKDF2_ITERATIONS;

  const candidate = {
    nodeEnv,
    appVersion: options.appVersion ?? merged.APP_VERSION ?? '0.1.0',
    host: merged.HOST ?? '127.0.0.1',
    port: ToInt(merged.PORT, 4173),
    appRoot,
    dataDir,
    dbPath: resolve(appRoot, merged.DB_PATH ?? join(dataDir, 'db', 'clinic.db')),
    keysDir: resolve(appRoot, merged.KEYS_DIR ?? join(dataDir, 'keys')),
    logsDir: resolve(appRoot, merged.LOGS_DIR ?? join(dataDir, 'logs')),
    migrationsDir: resolve(appRoot, merged.MIGRATIONS_DIR ?? join('database', 'migrations')),
    uiDir: resolve(appRoot, merged.UI_DIR ?? join('dist', 'ui')),
    backupDir: resolve(merged.BACKUP_DIR ?? join(homedir(), 'Documents', 'ClinicBackups')),
    logLevel: (merged.LOG_LEVEL ?? 'info') as AppConfig['logLevel'],
    sessionTimeoutMinutes: ToInt(merged.SESSION_TIMEOUT_MINUTES, 15),
    sessionAbsoluteHours: ToInt(merged.SESSION_ABSOLUTE_HOURS, 8),
    maxLoginAttempts: ToInt(merged.MAX_LOGIN_ATTEMPTS, 5),
    lockoutMinutes: ToInt(merged.LOCKOUT_MINUTES, 15),
    passwordMinLength: ToInt(merged.PASSWORD_MIN_LENGTH, 12),
    pbkdf2Iterations: ToInt(merged.PBKDF2_ITERATIONS, defaultIterations),
    forcePasswordChangeOnFirstLogin: ToBool(merged.FORCE_PASSWORD_CHANGE_ON_FIRST_LOGIN, false),
    demoShowcaseEnabled: ToBool(merged.DEMO_SHOWCASE_ENABLED, false),
    openBrowser: ToBool(merged.OPEN_BROWSER, nodeEnv !== 'test'),
    rateLimitEnabled: ToBool(merged.RATE_LIMIT_ENABLED, nodeEnv !== 'test'),
    maxConcurrentRequests: ToInt(merged.MAX_CONCURRENT_REQUESTS, 64),
    maxEventLoopLagMs: ToInt(merged.MAX_EVENT_LOOP_LAG_MS, 1500),
    overloadRetryAfterSeconds: ToInt(merged.OVERLOAD_RETRY_AFTER_SECONDS, 2),
    ...options.overrides,
  };

  const parsed = appConfigSchema.safeParse(candidate);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new ConfigError(`Invalid configuration: ${details}`);
  }
  return parsed.data;
}
