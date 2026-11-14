import { z } from 'zod';
import { DateField, DoctorParamSchema } from './appointment-schemas';
import { IsClockTime } from '../types/time-utils';

const TimeField = (label: string) =>
  z.string({ error: `${label} is required` }).trim().refine(IsClockTime, `${label} must be HH:MM (24 hour)`);

const RuleSchema = z
  .object({
    weekday: z
      .number({ error: 'Weekday is required' })
      .int('Weekday must be a whole number')
      .min(0, 'Weekday must be 0 (Sunday) to 6 (Saturday)')
      .max(6, 'Weekday must be 0 (Sunday) to 6 (Saturday)'),
    startTime: TimeField('Start time'),
    endTime: TimeField('End time'),
    slotMinutes: z
      .number()
      .int('Slot length must be a whole number of minutes')
      .min(5, 'Slot length must be at least 5 minutes')
      .max(120, 'Slot length must be at most 120 minutes')
      .optional(),
    effectiveFrom: DateField.optional(),
    effectiveTo: DateField.nullable().optional(),
  })
  .strict();

export type ScheduleRuleInput = z.infer<typeof RuleSchema>;

/** PUT body: either the bare array of the API spec or `{ rules: [...] }`. */
export const SetScheduleBodySchema = z
  .union([z.array(RuleSchema).max(70, 'At most 70 availability blocks'), z.object({ rules: z.array(RuleSchema).max(70) }).strict()])
  .transform((value): ScheduleRuleInput[] => (Array.isArray(value) ? value : value.rules));

const Instant = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)) && /T/.test(value), `${label} must be a valid date and time`);

export const AddTimeOffBodySchema = z
  .object({
    startsAt: Instant('Start'),
    endsAt: Instant('End'),
    reason: z
      .string()
      .trim()
      .max(200, 'Reason must be at most 200 characters')
      .transform((value) => (value === '' ? null : value))
      .nullable()
      .optional(),
  })
  .strict();

export const TimeOffParamsSchema = z
  .object({ id: DoctorParamSchema.shape.id, toid: z.uuid({ error: 'Time-off id is invalid' }) })
  .strict();

export const TimeOffQuerySchema = z.object({ from: DateField.optional() }).strict();

export const SlotsQuerySchema = z.object({ date: DateField }).strict();
