import { z } from 'zod';

const timeoutsSchema = z.object({
  actionMs: z.number().int().positive(),
  navigationMs: z.number().int().positive(),
  expectMs: z.number().int().positive(),
  apiMs: z.number().int().positive(),
});

const userSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  role: z.string().min(1),
  displayName: z.string().min(1),
});

export const environmentSchema = z.object({
  baseUrl: z.url(),
  apiBase: z.string().startsWith('/'),
  healthPath: z.string().startsWith('/'),
  timeouts: timeoutsSchema,
  retries: z.object({ ci: z.number().int().min(0), local: z.number().int().min(0) }),
  workers: z.number().int().positive(),
  viewports: z
    .array(z.object({ name: z.string().min(1), width: z.number().int().positive(), height: z.number().int().positive() }))
    .min(1),
  maxLoginAttempts: z.number().int().positive(),
  lockoutMinutes: z.number().int().positive(),
  inactivityTimeoutMinutes: z.number().int().positive(),
  slotMinutes: z.number().int().positive(),
});

export const userKeySchema = z.enum(['admin', 'doctor', 'nurse', 'receptionist', 'billingClerk', 'pharmacist']);
export type UserKey = z.infer<typeof userKeySchema>;

/** Sections not yet used by automation stay loosely validated and are tightened as specs need them. */
export const dataSchema = z.looseObject({
  schemaVersion: z.string().min(1),
  environment: environmentSchema,
  users: z.object({
    admin: userSchema,
    doctor: userSchema,
    nurse: userSchema,
    receptionist: userSchema,
    billingClerk: userSchema,
    pharmacist: userSchema,
  }),
  invalidCredentials: z.object({
    wrongPassword: z.string().min(1),
    unknownUser: z.object({ username: z.string().min(1), password: z.string().min(1) }),
  }),
  boundaries: z.looseObject({
    login: z.object({ emptyValues: z.object({ username: z.string(), password: z.string() }) }),
  }),
  rbac: z.looseObject({
    navByRole: z.record(z.string(), z.array(z.string())),
    dashboardByRole: z.record(z.string(), z.array(z.string())),
    forbiddenRoutes: z.record(z.string(), z.array(z.string())),
  }),
  pages: z.object({
    list: z.array(z.object({ name: z.string().min(1), path: z.string().startsWith('/') })).min(1),
  }),
  messages: z.looseObject({
    auth: z.object({
      invalidCredentials: z.string().min(1),
      accountLocked: z.string().min(1),
      sessionExpired: z.string().min(1),
    }),
  }),
});

export type TestData = z.infer<typeof dataSchema>;
export type UserData = z.infer<typeof userSchema>;
export type EnvironmentData = z.infer<typeof environmentSchema>;
