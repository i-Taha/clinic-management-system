import { z } from 'zod';
import { FindCatalogEntry } from '../types/module-catalog';

/** PUT /settings: a flat key/value map; keys and values are validated against the setting registry in the service. */
export const updateSettingsBody = z
  .record(z.string().min(1).max(80), z.unknown())
  .refine((map) => Object.keys(map).length > 0 && Object.keys(map).length <= 50, {
    message: 'send between 1 and 50 settings',
  });

export const moduleCodeParams = z.strictObject({
  code: z
    .string()
    .transform((value) => value.toUpperCase())
    .refine((value) => FindCatalogEntry(value) !== undefined, { message: 'unknown module' }),
});

export const moduleStateBody = z.strictObject({ enabled: z.boolean() });
