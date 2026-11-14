import { z } from 'zod';

/** Technical field bounds (data type sanity), NOT clinical limits (G-12, CQ-020). */
const MAX_COUNT = 100_000;
const MAX_LINES = 30;

const text = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} must be at most ${max} characters`);
const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .optional()
    .transform((value) => (value === '' ? undefined : value));

export const LineSchema = z
  .object({
    itemId: z.uuid('Invalid drug id').optional(),
    drugName: text('Drug', 200),
    strength: optionalText('Strength', 100),
    dose: text('Dose', 100),
    frequency: text('Frequency', 100),
    durationDays: z
      .number('Duration must be a number')
      .int('Duration must be a whole number of days')
      .min(1, 'Duration must be at least 1 day')
      .max(MAX_COUNT, 'Duration is too large'),
    quantity: z
      .number('Quantity must be a number')
      .int('Quantity must be a whole number')
      .min(1, 'Quantity must be at least 1')
      .max(MAX_COUNT, 'Quantity is too large'),
    instructions: optionalText('Instructions', 1000),
  })
  .strict();

const lines = z.array(LineSchema).min(1, 'Add at least one line').max(MAX_LINES, `At most ${MAX_LINES} lines`);
const overrideReason = z.string().trim().min(1, 'Override reason cannot be empty').max(500, 'Reason is too long');
const notes = z.string().trim().max(2000, 'Notes must be at most 2000 characters');

export const CreatePrescriptionSchema = z
  .object({ visitId: z.uuid('Invalid visit id'), lines, notes: notes.optional(), overrideReason: overrideReason.optional() })
  .strict();

export const UpdatePrescriptionSchema = z
  .object({ lines: lines.optional(), notes: notes.optional(), overrideReason: overrideReason.optional() })
  .strict()
  .refine((value) => value.lines !== undefined || value.notes !== undefined, 'Nothing to update');

export const CheckSchema = z
  .object({
    patientId: z.uuid('Invalid patient id').optional(),
    visitId: z.uuid('Invalid visit id').optional(),
    lines,
    excludePrescriptionId: z.uuid().optional(),
  })
  .strict()
  .refine((value) => (value.patientId === undefined) !== (value.visitId === undefined), 'Give either patientId or visitId');

export const IssueSchema = z.object({ overrideReason: overrideReason.optional() }).strict();

export const CancelSchema = z
  .object({ reason: z.string().trim().min(1, 'A reason is required').max(200, 'Reason must be at most 200 characters') })
  .strict();

export const IdParamsSchema = z.object({ id: z.uuid('Invalid id') }).strict();

const statusList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.enum(['draft', 'issued', 'partially_dispensed', 'dispensed', 'cancelled'])).min(1));

export const ListPrescriptionsQuerySchema = z
  .object({
    status: statusList.optional(),
    patientId: z.uuid().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

export const CreateLabOrderSchema = z
  .object({
    visitId: z.uuid('Invalid visit id'),
    testName: text('Test', 120),
    priority: z.enum(['routine', 'urgent'], 'Priority must be routine or urgent').default('routine'),
    notes: optionalText('Notes', 500),
  })
  .strict();

export const ListLabOrdersQuerySchema = z
  .object({
    status: z.enum(['ordered', 'resulted', 'cancelled']).optional(),
    visitId: z.uuid().optional(),
    patientId: z.uuid().optional(),
  })
  .strict();

export const LabResultSchema = z
  .object({
    result: text('Result', 500),
    unit: optionalText('Unit', 40),
    referenceRange: optionalText('Reference range', 100),
    abnormalFlag: z.enum(['normal', 'low', 'high', 'critical', 'unknown'], 'Choose an abnormal flag'),
    comment: optionalText('Comment', 500),
  })
  .strict();

export type CreatePrescriptionInput = z.infer<typeof CreatePrescriptionSchema>;
export type UpdatePrescriptionInput = z.infer<typeof UpdatePrescriptionSchema>;
export type CheckInput = z.infer<typeof CheckSchema>;
export type IssueInput = z.infer<typeof IssueSchema>;
export type CancelInput = z.infer<typeof CancelSchema>;
export type ListPrescriptionsQuery = z.infer<typeof ListPrescriptionsQuerySchema>;
export type CreateLabOrderInput = z.infer<typeof CreateLabOrderSchema>;
export type ListLabOrdersQuery = z.infer<typeof ListLabOrdersQuerySchema>;
export type LabResultInput = z.infer<typeof LabResultSchema>;
