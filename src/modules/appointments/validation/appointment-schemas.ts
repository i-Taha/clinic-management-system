import { z } from 'zod';
import { APPOINTMENT_STATUSES } from '../types/appointment-types';
import { IsIsoDate } from '../types/time-utils';

export const MAX_REASON_LENGTH = 500;
export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

const IdField = (label: string) => z.uuid({ error: `${label} is invalid` });

const InstantField = z
  .string({ error: 'Start time is required' })
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)) && /T/.test(value), 'Enter a valid date and time (ISO 8601)');

export const DateField = z
  .string({ error: 'Date is required' })
  .trim()
  .refine(IsIsoDate, 'Use the format YYYY-MM-DD');

const OptionalReason = z
  .string()
  .trim()
  .max(MAX_REASON_LENGTH, `Reason must be at most ${MAX_REASON_LENGTH} characters`)
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional();

export const IdParamSchema = z.object({ id: IdField('Id') }).strict();

export const BookBodySchema = z
  .object({
    patientId: IdField('Patient'),
    doctorId: IdField('Doctor'),
    startAt: InstantField,
    reason: OptionalReason,
  })
  .strict();

export const RescheduleBodySchema = z
  .object({ startAt: InstantField, doctorId: IdField('Doctor').optional() })
  .strict();

export const CancelBodySchema = z
  .object({
    reason: z
      .string({ error: 'A cancellation reason is required' })
      .trim()
      .min(1, 'A cancellation reason is required')
      .max(MAX_REASON_LENGTH, `Reason must be at most ${MAX_REASON_LENGTH} characters`),
  })
  .strict();

export const WalkInBodySchema = z
  .object({ patientId: IdField('Patient'), doctorId: IdField('Doctor'), reason: OptionalReason })
  .strict();

export const EmptyBodySchema = z.object({}).strict();

export const ListQuerySchema = z
  .object({
    date: DateField.optional(),
    from: DateField.optional(),
    to: DateField.optional(),
    doctorId: IdField('Doctor').optional(),
    patientId: IdField('Patient').optional(),
    status: z.enum(APPOINTMENT_STATUSES, { error: 'Unknown status' }).optional(),
    page: z.coerce.number({ error: 'page must be a number' }).int().min(1, 'page must be at least 1').max(10_000).default(1),
    pageSize: z.coerce
      .number({ error: 'pageSize must be a number' })
      .int()
      .min(1, 'pageSize must be at least 1')
      .max(MAX_PAGE_SIZE, `pageSize must be at most ${MAX_PAGE_SIZE}`)
      .default(DEFAULT_PAGE_SIZE),
  })
  .strict()
  .refine((query) => !query.date || (!query.from && !query.to), {
    message: 'Use either date or from/to',
    path: ['date'],
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'from must not be after to',
    path: ['to'],
  });

export const QueueQuerySchema = z
  .object({ date: DateField.optional(), doctorId: IdField('Doctor').optional() })
  .strict();

export const DoctorParamSchema = z.object({ id: IdField('Doctor') }).strict();
