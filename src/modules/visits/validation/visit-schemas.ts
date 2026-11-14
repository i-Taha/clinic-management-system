import { z } from 'zod';

/** Maximum characters of any clinical free-text field (testing data.json boundaries.noteLength.max). */
export const MAX_TEXT_LENGTH = 10_000;

const IdSchema = z.string().min(1).max(64);
const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date in YYYY-MM-DD format')
  .refine((value) => new Date(`${value}T00:00:00Z`).toISOString().startsWith(value), {
    message: 'must be a real calendar date',
  });
const ClinicalText = z.string().max(MAX_TEXT_LENGTH, `must be at most ${MAX_TEXT_LENGTH} characters`);
const RequiredText = ClinicalText.refine((value) => value.trim().length > 0, 'must not be empty');
const WholeNumber = z.number({ error: 'must be a number' }).int('must be a whole number');

export const IdParamsSchema = z.object({ id: IdSchema }).strict();
export const DiagnosisParamsSchema = z.object({ id: IdSchema, did: IdSchema }).strict();

export const StartVisitSchema = z
  .object({
    appointmentId: IdSchema.optional(),
    patientId: IdSchema.optional(),
    doctorId: IdSchema.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.appointmentId) {
      if (value.patientId || value.doctorId) {
        ctx.addIssue({
          code: 'custom',
          path: ['appointmentId'],
          message: 'give either appointmentId or patientId with doctorId, not both',
        });
      }
      return;
    }
    if (!value.patientId) ctx.addIssue({ code: 'custom', path: ['patientId'], message: 'patientId is required for a walk-in visit' });
    if (!value.doctorId) ctx.addIssue({ code: 'custom', path: ['doctorId'], message: 'doctorId is required for a walk-in visit' });
  });
export type StartVisitInput = z.infer<typeof StartVisitSchema>;

export const UpdateVisitSchema = z
  .object({
    chiefComplaint: ClinicalText.optional(),
    history: ClinicalText.optional(),
    examination: ClinicalText.optional(),
    plan: ClinicalText.optional(),
    followUpDate: IsoDateSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });
export type UpdateVisitInput = z.infer<typeof UpdateVisitSchema>;

export const VisitListQuerySchema = z
  .object({
    status: z.enum(['open', 'completed']).optional(),
    patientId: IdSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();
export type VisitListQuery = z.infer<typeof VisitListQuerySchema>;

export const VitalsSchema = z
  .object({
    systolicMmhg: WholeNumber.optional(),
    diastolicMmhg: WholeNumber.optional(),
    heartRateBpm: WholeNumber.optional(),
    temperatureCx10: WholeNumber.optional(),
    respiratoryRate: WholeNumber.optional(),
    spo2Pct: WholeNumber.optional(),
    weightG: WholeNumber.optional(),
    heightMm: WholeNumber.optional(),
  })
  .strict();
export type VitalsBody = z.infer<typeof VitalsSchema>;

export const Icd10QuerySchema = z.object({ q: z.string().trim().max(100).default('') }).strict();

export const AddDiagnosisSchema = z
  .object({
    icd10Code: z.string().trim().min(1, 'is required').max(20),
    isPrimary: z.boolean().default(false),
    comment: ClinicalText.optional(),
  })
  .strict();
export type AddDiagnosisInput = z.infer<typeof AddDiagnosisSchema>;

export const CreateNoteSchema = z
  .object({ noteType: z.enum(['soap', 'free']).default('soap'), body: RequiredText })
  .strict();
export type CreateNoteInput = z.infer<typeof CreateNoteSchema>;

export const UpdateNoteSchema = z.object({ body: RequiredText }).strict();
export type UpdateNoteInput = z.infer<typeof UpdateNoteSchema>;

export const AddendumSchema = z
  .object({ body: RequiredText, reason: z.string().trim().min(1, 'is required').max(500) })
  .strict();
export type AddendumInput = z.infer<typeof AddendumSchema>;
