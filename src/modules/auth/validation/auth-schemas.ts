import { z } from 'zod';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 32;
export const REASON_MIN = 15;
export const REASON_MAX = 500;

const usernameField = z
  .string()
  .trim()
  .min(USERNAME_MIN, `Username must be at least ${USERNAME_MIN} characters`)
  .max(USERNAME_MAX, `Username must be at most ${USERNAME_MAX} characters`)
  .regex(/^[A-Za-z0-9._-]+$/, 'Username may contain letters, digits, dot, underscore and hyphen only');

/** Passwords are never trimmed or normalised; length policy is enforced by PasswordPolicyService. */
const passwordField = z.string().max(1024, 'Password is too long');

export const loginBodySchema = z
  .object({
    username: z.string().trim().min(1, 'Required').max(100),
    password: z.string().min(1, 'Required').max(1024),
  })
  .strict();

export const changePasswordBodySchema = z
  .object({ currentPassword: z.string().min(1, 'Required').max(1024), newPassword: passwordField })
  .strict();

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour such as #2f6fed');
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional();

export const createUserBodySchema = z
  .object({
    username: usernameField,
    displayName: z.string().trim().min(1, 'Required').max(100),
    roleId: z.string().trim().min(1, 'Required').max(40),
    initialPassword: passwordField,
    isDoctor: z.boolean().optional(),
    specialty: optionalText(100),
    licenseNumber: optionalText(60),
    calendarColor: hexColor.nullable().optional(),
  })
  .strict();

export const updateUserBodySchema = z
  .object({
    displayName: z.string().trim().min(1, 'Required').max(100).optional(),
    roleId: z.string().trim().min(1).max(40).optional(),
    isDoctor: z.boolean().optional(),
    specialty: optionalText(100),
    licenseNumber: optionalText(60),
    calendarColor: hexColor.nullable().optional(),
  })
  .strict();

export const resetPasswordBodySchema = z.object({ newPassword: passwordField.optional() }).strict();

const queryBoolean = z.enum(['true', 'false']).transform((value) => value === 'true');

export const listUsersQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    role: z.string().trim().max(40).optional(),
    active: queryBoolean.optional(),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

export const idParamsSchema = z.object({ id: z.string().trim().min(1).max(64) }).strict();

export const startBreakGlassBodySchema = z
  .object({
    patientId: z.string().trim().min(1, 'Required').max(64),
    reason: z
      .string()
      .trim()
      .min(REASON_MIN, `A reason of at least ${REASON_MIN} characters is required`)
      .max(REASON_MAX),
  })
  .strict();

export const reviewBreakGlassBodySchema = z
  .object({
    outcome: z.enum(['justified', 'not_justified', 'escalated']),
    note: z.string().trim().max(1000).optional(),
  })
  .strict();

export const listBreakGlassQuerySchema = z
  .object({
    reviewed: queryBoolean.optional(),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

export const emptyBodySchema = z.object({}).strict();
