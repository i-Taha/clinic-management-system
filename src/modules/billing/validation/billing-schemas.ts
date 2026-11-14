import { z } from 'zod';
import { ContainsPanLike } from '../service/pan-guard';
import { IsValidToken } from '../service/simulated-card-terminal';

export const MAX_PRICE_CENTS = 100_000_000;
export const MAX_LINE_QUANTITY = 999;
export const MAX_LINES = 50;
const UUID = z.string().uuid();

/** Free text that must never carry a card number (BR-BIL-05, G-34). */
function SafeText(min: number, max: number) {
  return z
    .string()
    .trim()
    .min(min, 'Required')
    .max(max, `At most ${max} characters`)
    .refine((value) => !ContainsPanLike(value), 'Card numbers must not be entered here');
}

const Cents = z
  .number({ error: 'Enter a whole number of cents' })
  .int('Enter a whole number of cents')
  .min(0, 'Must not be negative')
  .max(MAX_PRICE_CENTS, `At most ${MAX_PRICE_CENTS} cents`);

const PositiveCents = z
  .number({ error: 'Enter a whole number of cents' })
  .int('Enter a whole number of cents')
  .min(1, 'Must be greater than 0')
  .max(MAX_PRICE_CENTS, `At most ${MAX_PRICE_CENTS} cents`);

export const IdParamsSchema = z.object({ id: UUID }).strict();

export const CreateServiceSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9_-]{1,31}$/, 'Use 2-32 letters, digits, dash or underscore'),
    name: SafeText(1, 120),
    priceCents: Cents,
    taxApplicable: z.boolean().default(false),
  })
  .strict();
export type CreateServiceInput = z.infer<typeof CreateServiceSchema>;

export const UpdateServiceSchema = z
  .object({
    name: SafeText(1, 120).optional(),
    priceCents: Cents.optional(),
    taxApplicable: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to change');
export type UpdateServiceInput = z.infer<typeof UpdateServiceSchema>;

export const ListServicesQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    active: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(200).default(50),
  })
  .strict();
export type ListServicesQuery = z.infer<typeof ListServicesQuerySchema>;

const LineInput = z
  .object({
    serviceId: UUID,
    quantity: z.number().int('Whole numbers only').min(1, 'At least 1').max(MAX_LINE_QUANTITY),
  })
  .strict();
export type LineInput = z.infer<typeof LineInput>;

export const CreateInvoiceSchema = z
  .object({
    visitId: UUID.optional(),
    patientId: UUID.optional(),
    lines: z.array(LineInput).max(MAX_LINES).default([]),
  })
  .strict()
  .refine((value) => (value.visitId !== undefined) !== (value.patientId !== undefined), {
    message: 'Provide either visitId or patientId',
    path: ['visitId'],
  });
export type CreateInvoiceInput = z.infer<typeof CreateInvoiceSchema>;

export const UpdateInvoiceSchema = z
  .object({
    lines: z.array(LineInput).max(MAX_LINES).optional(),
    discountCents: Cents.optional(),
    discountReason: SafeText(1, 200).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to change');
export type UpdateInvoiceInput = z.infer<typeof UpdateInvoiceSchema>;

export const ListInvoicesQuerySchema = z
  .object({
    status: z.enum(['draft', 'issued', 'partially_paid', 'paid', 'void']).optional(),
    patientId: UUID.optional(),
    from: z.string().date('Use YYYY-MM-DD').optional(),
    to: z.string().date('Use YYYY-MM-DD').optional(),
    outstanding: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();
export type ListInvoicesQuery = z.infer<typeof ListInvoicesQuerySchema>;

export const VoidInvoiceSchema = z.object({ reason: SafeText(1, 200) }).strict();
export type VoidInvoiceInput = z.infer<typeof VoidInvoiceSchema>;

export const RecordPaymentSchema = z
  .object({
    method: z.enum(['cash', 'card_simulated']),
    amountCents: PositiveCents,
    reference: SafeText(1, 60).optional(),
    cardToken: z
      .string()
      .refine(IsValidToken, 'Use a simulated test token such as SIM-APPROVE or SIM-DECLINE')
      .optional(),
  })
  .strict()
  .refine((value) => value.method === 'card_simulated' || value.cardToken === undefined, {
    message: 'A card token is only used for simulated card payments',
    path: ['cardToken'],
  });
export type RecordPaymentInput = z.infer<typeof RecordPaymentSchema>;

export const RequestRefundSchema = z
  .object({ amountCents: PositiveCents, reason: SafeText(3, 200) })
  .strict();
export type RequestRefundInput = z.infer<typeof RequestRefundSchema>;

export const DecideRefundSchema = z.object({ note: SafeText(1, 200).optional() }).strict();
export type DecideRefundInput = z.infer<typeof DecideRefundSchema>;

export const ListRefundsQuerySchema = z
  .object({ status: z.enum(['requested', 'approved', 'rejected']).optional() })
  .strict();
export type ListRefundsQuery = z.infer<typeof ListRefundsQuerySchema>;

export const IdempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(100)
  .regex(/^[A-Za-z0-9._:-]+$/);
