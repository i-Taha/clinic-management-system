import { z } from 'zod';
import { IsValidEmail, NAME_PATTERN, NormalizePhone, POSTAL_PATTERN } from './patient-rules';

const NAME_MESSAGE = 'Use letters, spaces, hyphens, periods or apostrophes only';
const PHONE_MESSAGE = 'Enter a valid 10-digit US phone number';

const NameField = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(80, `${label} must be at most 80 characters`)
    .regex(NAME_PATTERN, NAME_MESSAGE);

const PhoneField = z
  .string({ error: 'Phone is required' })
  .trim()
  .min(1, 'Phone is required')
  .transform((value, context) => {
    const normalized = NormalizePhone(value);
    if (!normalized) context.addIssue({ code: 'custom', message: PHONE_MESSAGE });
    return normalized ?? value;
  });

/** Optional text: '' and null both clear the value. */
const OptionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional();

const OptionalPhone = z
  .string()
  .trim()
  .transform((value, context) => {
    if (value === '') return null;
    const normalized = NormalizePhone(value);
    if (!normalized) context.addIssue({ code: 'custom', message: PHONE_MESSAGE });
    return normalized;
  })
  .nullable()
  .optional();

const OptionalEmail = z
  .string()
  .trim()
  .max(254, 'Email must be at most 254 characters')
  .transform((value, context) => {
    if (value === '') return null;
    if (!IsValidEmail(value)) context.addIssue({ code: 'custom', message: 'Enter a valid email address' });
    return value;
  })
  .nullable()
  .optional();

const OptionalState = z
  .string()
  .trim()
  .transform((value, context) => {
    if (value === '') return null;
    if (!/^[A-Za-z]{2}$/.test(value))
      context.addIssue({ code: 'custom', message: 'Use a 2-letter state code' });
    return value.toUpperCase();
  })
  .nullable()
  .optional();

const OptionalPostal = z
  .string()
  .trim()
  .transform((value, context) => {
    if (value === '') return null;
    if (!POSTAL_PATTERN.test(value)) context.addIssue({ code: 'custom', message: 'Use a 5-digit ZIP code' });
    return value;
  })
  .nullable()
  .optional();

const BirthDateField = z
  .string({ error: 'Date of birth is required' })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date (YYYY-MM-DD)');

const SexField = z.enum(['F', 'M', 'X', 'U'], { error: 'Sex is required (F, M, X or U)' });
const BloodGroupField = z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']).nullable().optional();

const EmergencyContactField = z
  .object({ name: OptionalText(80, 'Contact name'), phone: OptionalPhone })
  .strict()
  .optional();

const ReasonField = z.string().trim().min(5, 'Reason must be at least 5 characters').max(200);

const PrivacyAckField = z
  .object({
    documentVersion: z.string().trim().min(1, 'Notice version is required').max(40),
    method: z.enum(['in_person', 'written', 'electronic']),
  })
  .strict()
  .optional();

export const CreatePatientSchema = z
  .object({
    firstName: NameField('First name'),
    lastName: NameField('Last name'),
    birthDate: BirthDateField,
    sex: SexField,
    phone: PhoneField,
    email: OptionalEmail,
    address: OptionalText(120, 'Address'),
    city: OptionalText(60, 'City'),
    state: OptionalState,
    postalCode: OptionalPostal,
    emergencyContact: EmergencyContactField,
    bloodGroup: BloodGroupField,
    notes: OptionalText(1000, 'Notes'),
    confirmNotDuplicate: z.boolean().optional(),
    duplicateReason: ReasonField.optional(),
    privacyNoticeAck: PrivacyAckField,
  })
  .strict();

export const DuplicateCheckSchema = z
  .object({
    firstName: NameField('First name'),
    lastName: NameField('Last name'),
    birthDate: BirthDateField,
    phone: OptionalPhone,
  })
  .strict();

/** MRN is deliberately absent: `.strict()` rejects it (BR-PAT-01, AC-PAT-003-2). */
export const UpdatePatientSchema = z
  .object({
    firstName: NameField('First name').optional(),
    lastName: NameField('Last name').optional(),
    birthDate: BirthDateField.optional(),
    sex: SexField.optional(),
    phone: PhoneField.optional(),
    email: OptionalEmail,
    address: OptionalText(120, 'Address'),
    city: OptionalText(60, 'City'),
    state: OptionalState,
    postalCode: OptionalPostal,
    emergencyContact: EmergencyContactField,
    bloodGroup: BloodGroupField,
    notes: OptionalText(1000, 'Notes'),
    reason: ReasonField.optional(),
    expectedUpdatedAt: z.string().trim().max(40).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== 'reason' && key !== 'expectedUpdatedAt'), {
    message: 'Provide at least one field to change',
  });

export const StatusChangeSchema = z.object({ reason: ReasonField }).strict();
export const OptionalReasonSchema = z.object({ reason: ReasonField.optional() }).strict();

export const IdParamSchema = z.object({ id: z.uuid({ error: 'Invalid id' }) }).strict();

export const ListQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    active: z.enum(['true', 'false', 'all']).default('true'),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

export type CreatePatientInput = z.infer<typeof CreatePatientSchema>;
export type UpdatePatientInput = z.infer<typeof UpdatePatientSchema>;
export type DuplicateCheckInput = z.infer<typeof DuplicateCheckSchema>;
