import { z, type ZodType } from 'zod';
import type { SettingGroup, SettingValueType, TypedSettingValue } from '../types/settings-types';

export interface SettingDefinition {
  key: string;
  group: SettingGroup;
  valueType: SettingValueType;
  defaultValue: TypedSettingValue;
  description: string;
  note?: string;
  schema: ZodType;
}

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

const dayHours = z
  .strictObject({
    open: z.string().regex(TIME_OF_DAY, 'use HH:MM'),
    close: z.string().regex(TIME_OF_DAY, 'use HH:MM'),
  })
  .refine((hours) => hours.open < hours.close, { message: 'closing time must be after opening time' })
  .nullable();

const workingHours = z.strictObject(
  Object.fromEntries(DAYS.map((day) => [day, dayHours])) as Record<(typeof DAYS)[number], typeof dayHours>,
);

const vitalRange = z
  .strictObject({ min: z.number().finite().optional(), max: z.number().finite().optional() })
  .refine((range) => range.min === undefined || range.max === undefined || range.min <= range.max, {
    message: 'min must not exceed max',
  });

const DEFAULT_HOURS = Object.fromEntries(
  DAYS.map((day) => [day, day === 'sat' || day === 'sun' ? null : { open: '08:00', close: '17:00' }]),
);

const text = (max: number) => z.string().trim().max(max);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

/**
 * Registry of every typed setting (data-model section 8). Unknown keys are rejected. Defaults are neutral
 * placeholders: nothing here is clinical, legal or tax advice (G-12). Module enable switches live in
 * `modules.<code>.enabled` and are managed ONLY by ModuleStateService.
 */
export const SETTING_DEFINITIONS: readonly SettingDefinition[] = [
  {
    key: 'clinic.name',
    group: 'clinic',
    valueType: 'string',
    defaultValue: 'My Clinic',
    description: 'Clinic name shown on printouts',
    schema: text(120).min(1, 'required'),
  },
  {
    key: 'clinic.phone',
    group: 'clinic',
    valueType: 'string',
    defaultValue: '',
    description: 'Clinic phone number',
    schema: text(40),
  },
  {
    key: 'clinic.address',
    group: 'clinic',
    valueType: 'string',
    defaultValue: '',
    description: 'Clinic postal address',
    schema: text(200),
  },
  {
    key: 'clinic.workingHours',
    group: 'clinic',
    valueType: 'json',
    defaultValue: DEFAULT_HOURS,
    description: 'Opening hours per weekday (null = closed)',
    note: 'Placeholder hours; set the real schedule.',
    schema: workingHours,
  },
  {
    key: 'appointments.defaultSlotMinutes',
    group: 'operations',
    valueType: 'integer',
    defaultValue: 15,
    description: 'Default appointment slot length (minutes)',
    note: 'Assumption A22.',
    schema: int(5, 120),
  },
  {
    key: 'appointments.noShowGraceMinutes',
    group: 'operations',
    valueType: 'integer',
    defaultValue: 30,
    description: 'Minutes after start before an appointment may be marked no-show',
    schema: int(0, 240),
  },
  {
    key: 'inventory.nearExpiryDays',
    group: 'operations',
    valueType: 'integer',
    defaultValue: 60,
    description: 'Days before expiry when stock is flagged near-expiry',
    schema: int(1, 730),
  },
  {
    key: 'billing.currency',
    group: 'billing',
    valueType: 'string',
    defaultValue: 'USD',
    description: 'Currency (MVP supports USD only)',
    schema: z.literal('USD', { error: 'only USD is supported' }),
  },
  {
    key: 'billing.taxRateBp',
    group: 'billing',
    valueType: 'integer',
    defaultValue: 0,
    description: 'Tax rate in basis points (825 = 8.25%)',
    note: 'Stays 0 until the tax basis is approved (CQ-019).',
    schema: int(0, 10000),
  },
  {
    key: 'billing.maxDiscountPercent',
    group: 'billing',
    valueType: 'integer',
    defaultValue: 100,
    description: 'Highest discount percentage staff may apply',
    schema: int(0, 100),
  },
  {
    key: 'security.sessionTimeoutMinutes',
    group: 'security',
    valueType: 'integer',
    defaultValue: 15,
    description: 'Idle session timeout (minutes)',
    schema: int(1, 240),
  },
  {
    key: 'security.maxLoginAttempts',
    group: 'security',
    valueType: 'integer',
    defaultValue: 5,
    description: 'Failed sign-ins before lockout',
    schema: int(3, 20),
  },
  {
    key: 'security.lockoutMinutes',
    group: 'security',
    valueType: 'integer',
    defaultValue: 15,
    description: 'Lockout duration (minutes)',
    schema: int(1, 1440),
  },
  {
    key: 'security.passwordMinLength',
    group: 'security',
    valueType: 'integer',
    defaultValue: 12,
    description: 'Minimum password length',
    schema: int(8, 128),
  },
  {
    key: 'security.forcePasswordChangeOnFirstLogin',
    group: 'security',
    valueType: 'boolean',
    defaultValue: false,
    description: 'Force a password change at first sign-in',
    schema: z.boolean(),
  },
  {
    key: 'security.pbkdf2Iterations',
    group: 'security',
    valueType: 'integer',
    defaultValue: 600000,
    description: 'PBKDF2 iterations for new password hashes (minimum 600000)',
    note: 'Read by AUT at start-up; restart to apply.',
    schema: int(600000, 10_000_000),
  },
  {
    key: 'retention.yearsAfterLastEncounter',
    group: 'retention',
    valueType: 'integer',
    defaultValue: 10,
    description: 'Years to keep a patient record after the last encounter',
    note: 'Documented minimum is 6 years (BR-SET-04). Nothing is ever deleted automatically.',
    schema: int(6, 100),
  },
  {
    key: 'retention.auditLogYears',
    group: 'retention',
    valueType: 'integer',
    defaultValue: 6,
    description: 'Years to keep audit records',
    note: 'Minimum 6 years.',
    schema: int(6, 100),
  },
  {
    key: 'backup.directory',
    group: 'backup',
    valueType: 'string',
    defaultValue: '',
    description: 'Backup folder (empty = default Documents\\ClinicBackups)',
    schema: text(260).refine((value) => !value.includes('\0'), 'invalid path'),
  },
  {
    key: 'vitals.ranges',
    group: 'clinical',
    valueType: 'json',
    defaultValue: {},
    description: 'Plausibility ranges per vital sign (empty = only numeric checks)',
    note: 'Empty until a clinician approves values (CQ-020).',
    schema: z.record(z.string().min(1).max(40), vitalRange),
  },
];

const BY_KEY = new Map(SETTING_DEFINITIONS.map((definition) => [definition.key, definition]));

export function FindSettingDefinition(key: string): SettingDefinition | undefined {
  return BY_KEY.get(key);
}
