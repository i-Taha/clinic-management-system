import { z } from 'zod';
import { NO_KNOWN_ALLERGIES_MARKER } from '../types/clinical-types';

const SEVERITY = ['mild', 'moderate', 'severe', 'unknown'] as const;

const Allergen = z
  .string({ error: 'Substance is required' })
  .trim()
  .min(1, 'Substance is required')
  .max(100, 'Substance must be at most 100 characters')
  .refine((value) => value !== NO_KNOWN_ALLERGIES_MARKER, 'Use the "No known allergies" action instead');

const FreeText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional();

/** Either `{ allergen, reaction?, severity? }` or `{ noKnownAllergies: true }` (explicit NKA statement). */
export const AddAllergySchema = z
  .object({
    allergen: Allergen.optional(),
    reaction: FreeText(200, 'Reaction'),
    severity: z.enum(SEVERITY).default('unknown'),
    noKnownAllergies: z.literal(true).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.noKnownAllergies) {
      if (value.allergen !== undefined) {
        context.addIssue({
          code: 'custom',
          path: ['allergen'],
          message: 'Not allowed with "No known allergies"',
        });
      }
      return;
    }
    if (value.allergen === undefined) {
      context.addIssue({ code: 'custom', path: ['allergen'], message: 'Substance is required' });
    }
  });

export const UpdateAllergySchema = z
  .object({
    status: z.enum(['active', 'resolved']).optional(),
    reaction: FreeText(200, 'Reaction'),
    severity: z.enum(SEVERITY).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to change' });

const ConditionText = z
  .string({ error: 'Condition is required' })
  .trim()
  .min(1, 'Condition is required')
  .max(120, 'Condition must be at most 120 characters');

const OnsetYear = z.number().int().min(1900, 'Year must be 1900 or later').max(2200).nullable().optional();

export const AddConditionSchema = z.object({ condition: ConditionText, onsetYear: OnsetYear }).strict();

export const UpdateConditionSchema = z
  .object({
    status: z.enum(['active', 'resolved']).optional(),
    onsetYear: OnsetYear,
    condition: ConditionText.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to change' });

export const AddConsentSchema = z
  .object({
    consentType: z.enum(['privacy_notice', 'treatment', 'data_sharing']),
    documentVersion: z
      .string({ error: 'Notice version is required' })
      .trim()
      .min(1, 'Notice version is required')
      .max(40),
    method: z.enum(['in_person', 'written', 'electronic']),
  })
  .strict();

export const PatientSubIdSchema = z
  .object({
    id: z.uuid({ error: 'Invalid id' }),
    subId: z.uuid({ error: 'Invalid id' }),
  })
  .strict();

export type AddAllergyInput = z.infer<typeof AddAllergySchema>;
export type UpdateAllergyInput = z.infer<typeof UpdateAllergySchema>;
export type AddConditionInput = z.infer<typeof AddConditionSchema>;
export type UpdateConditionInput = z.infer<typeof UpdateConditionSchema>;
export type AddConsentInput = z.infer<typeof AddConsentSchema>;
