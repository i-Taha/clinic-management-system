import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const rangeParams = z.object({ from: isoDate, to: isoDate });
export const asOfParams = z.object({ asOf: isoDate });

export interface RevenueRow {
  key: string;
  label?: string;
  grossCents: number;
  refundsCents: number;
}
