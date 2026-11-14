import { z } from 'zod';

export const MAX_PAGE_SIZE = 100;
const MAX_QUANTITY = 1_000_000;

const sku = z
  .string()
  .trim()
  .min(1, 'SKU is required')
  .max(40, 'SKU must be at most 40 characters')
  .regex(/^[A-Za-z0-9._-]+$/, 'SKU may only contain letters, digits, dot, dash and underscore');
const name = z.string().trim().min(1, 'Name is required').max(120, 'Name must be at most 120 characters');
const unit = z.string().trim().min(1, 'Unit is required').max(30, 'Unit must be at most 30 characters');
const category = z.enum(['medicine', 'supply']);
const reorderLevel = z
  .number()
  .int('Reorder level must be a whole number')
  .min(0, 'Reorder level cannot be negative')
  .max(MAX_QUANTITY, 'Reorder level is too large');

export const CreateItemSchema = z
  .object({
    sku,
    name,
    category,
    unit,
    reorderLevel: reorderLevel.default(0),
    isControlled: z.boolean().optional(),
  })
  .strict();

export const UpdateItemSchema = z
  .object({
    name: name.optional(),
    category: category.optional(),
    unit: unit.optional(),
    reorderLevel: reorderLevel.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to change' });

export const IdParamsSchema = z.object({ id: z.uuid('Invalid id') }).strict();

export const ListItemsQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional(),
    category: category.optional(),
    lowStock: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(25),
  })
  .strict();

export const SearchCatalogueQuerySchema = z
  .object({ q: z.string().trim().max(80).default(''), limit: z.coerce.number().int().min(1).max(50).default(20) })
  .strict();

export type CreateItemInput = z.infer<typeof CreateItemSchema>;
export type UpdateItemInput = z.infer<typeof UpdateItemSchema>;
export type ListItemsQuery = z.infer<typeof ListItemsQuerySchema>;
