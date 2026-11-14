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
    openBrowser: z.boolean(),
    rateLimitEnabled: z.boolean(),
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
