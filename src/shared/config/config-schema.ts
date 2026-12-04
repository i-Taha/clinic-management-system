import { z } from 'zod';

/** Minimum PBKDF2 iterations allowed outside the test environment (OWASP Password Storage Cheat Sheet, ADR-005). */
export const MIN_PRODUCTION_PBKDF2_ITERATIONS = 600_000;

export const nodeEnvSchema = z.enum(['development', 'test', 'production']);

export const appConfigSchema = z
  .object({
    nodeEnv: nodeEnvSchema,
    appVersion: z.string().min(1),
    /** Always loopback (G-16). Any other value is rejected. */
    host: z.literal('127.0.0.1'),
    port: z.number().int().min(1024).max(65535),
    appRoot: z.string().min(1),
    dataDir: z.string().min(1),
    dbPath: z.string().min(1),
    keysDir: z.string().min(1),
    logsDir: z.string().min(1),
    migrationsDir: z.string().min(1),
    uiDir: z.string().min(1),
    backupDir: z.string().min(1),
    logLevel: z.enum(['debug', 'info', 'warn', 'error']),
    sessionTimeoutMinutes: z.number().int().min(1).max(240),
    sessionAbsoluteHours: z.number().int().min(1).max(24),
    maxLoginAttempts: z.number().int().min(3).max(20),
    lockoutMinutes: z.number().int().min(1).max(1440),
    passwordMinLength: z.number().int().min(8).max(128),
    pbkdf2Iterations: z.number().int().min(1000),
    forcePasswordChangeOnFirstLogin: z.boolean(),
    /** DEMO ONLY: lets the `showcase` role (every permission) sign in. Default false (security-design 4.5). */
    demoShowcaseEnabled: z.boolean(),
    openBrowser: z.boolean(),
    rateLimitEnabled: z.boolean(),
    /** Overload protection (PERF-05): concurrent API requests before 503 SERVER_BUSY; 0 turns the limit off. */
    maxConcurrentRequests: z.number().int().min(0).max(10_000),
    /** Event-loop delay (ms) above which new API requests get 503 SERVER_BUSY; 0 turns the check off. */
    maxEventLoopLagMs: z.number().int().min(0).max(60_000),
    /** `Retry-After` seconds sent with 503 SERVER_BUSY. */
    overloadRetryAfterSeconds: z.number().int().min(1).max(300),
  })
  .superRefine((value, ctx) => {
    if (value.nodeEnv !== 'test' && value.pbkdf2Iterations < MIN_PRODUCTION_PBKDF2_ITERATIONS) {
      ctx.addIssue({
        code: 'custom',
        path: ['pbkdf2Iterations'],
        message: `must be at least ${MIN_PRODUCTION_PBKDF2_ITERATIONS} outside the test environment`,
      });
    }
  });

export type AppConfig = z.infer<typeof appConfigSchema>;
export type NodeEnv = z.infer<typeof nodeEnvSchema>;
