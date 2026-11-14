import { z } from 'zod';
import { MAX_PAGE_SIZE } from './item-schemas';

const MAX_QUANTITY = 1_000_000;

/** Calendar date YYYY-MM-DD that really exists (rejects 2026-02-30). */
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Not a valid calendar date');

export const ReceiveBatchSchema = z
  .object({
    batchNumber: z
      .string()
      .trim()
      .min(1, 'Batch number is required')
      .max(60, 'Batch number must be at most 60 characters'),
    expiryDate: isoDate,
    quantity: z
      .number()
      .int('Quantity must be a whole number')
      .min(1, 'Quantity must be at least 1')
      .max(MAX_QUANTITY, 'Quantity is too large'),
    unitCostCents: z.number().int('Cost must be whole cents').min(0, 'Cost cannot be negative').optional(),
  })
  .strict();

export const AdjustStockSchema = z
  .object({
    batchId: z.uuid('Invalid batch id'),
    quantityDelta: z
      .number()
      .int('Adjustment must be a whole number')
      .refine((value) => value !== 0, 'Adjustment cannot be zero')
      .refine((value) => Math.abs(value) <= MAX_QUANTITY, 'Adjustment is too large'),
    reason: z.string().trim().min(1, 'A reason is required').max(500, 'Reason must be at most 500 characters'),
  })
  .strict();

export const MovementsQuerySchema = z
  .object({
    itemId: z.uuid('Invalid item id').optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(25),
  })
  .strict();

export const IdempotencyKeySchema = z
  .string()
  .regex(/^[A-Za-z0-9_.:-]{8,100}$/, 'Idempotency-Key must be 8-100 characters (letters, digits, _ . : -)');

export const DispenseSchema = z
  .object({
    prescriptionLineId: z.string().trim().min(1, 'Prescription line is required').max(64),
    quantity: z
      .number()
      .int('Quantity must be a whole number')
      .min(1, 'Quantity must be at least 1')
      .max(MAX_QUANTITY, 'Quantity is too large'),
    batchId: z.uuid('Invalid batch id').optional(),
    /** Alternative to the Idempotency-Key header for clients that cannot set headers (the UI kit API client). */
    idempotencyKey: IdempotencyKeySchema.optional(),
  })
  .strict();

export type ReceiveBatchInput = z.infer<typeof ReceiveBatchSchema>;
export type AdjustStockInput = z.infer<typeof AdjustStockSchema>;
export type MovementsQuery = z.infer<typeof MovementsQuerySchema>;
export type DispenseInput = z.infer<typeof DispenseSchema>;
