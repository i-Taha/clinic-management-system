import { z } from 'zod';

const isoInstant = z
  .string()
  .datetime({ message: 'Use an ISO-8601 UTC timestamp, e.g. 2026-11-14T00:00:00Z' });
const idText = z.string().trim().min(1).max(200);

const filterShape = {
  userId: idText.optional(),
  action: idText.optional(),
  entityType: idText.optional(),
  entityId: idText.optional(),
  outcome: z.enum(['success', 'denied', 'failure']).optional(),
  from: isoInstant.optional(),
  to: isoInstant.optional(),
};

function FromNotAfterTo(value: { from?: string; to?: string }, ctx: z.RefinementCtx): void {
  if (value.from && value.to && value.from > value.to) {
    ctx.addIssue({ code: 'custom', path: ['to'], message: 'The end must not be before the start' });
  }
}

export const listQuerySchema = z
  .object({
    ...filterShape,
    after: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
  })
  .strict()
  .superRefine(FromNotAfterTo);

export const verifyQuerySchema = z
  .object({
    fromSeq: z.coerce.number().int().positive().optional(),
    toSeq: z.coerce.number().int().positive().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.fromSeq && value.toSeq && value.fromSeq > value.toSeq) {
      ctx.addIssue({ code: 'custom', path: ['toSeq'], message: 'toSeq must not be less than fromSeq' });
    }
  });

export const exportQuerySchema = z
  .object({
    ...filterShape,
    reason: z
      .string()
      .trim()
      .min(1, 'A reason is required to export audit data')
      .max(500, 'The reason must be at most 500 characters'),
  })
  .strict()
  .superRefine(FromNotAfterTo);

export const integrityStatusQuerySchema = z.object({}).strict();

export type ListQuery = z.infer<typeof listQuerySchema>;
export type VerifyQuery = z.infer<typeof verifyQuerySchema>;
export type ExportQuery = z.infer<typeof exportQuerySchema>;
