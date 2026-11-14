import { AppError } from '../../../shared/http';
import type { BatchRow, BatchStatus, BatchView } from '../types/inventory-types';
import { DaysBetween, NearExpiryDays, Today, type InventoryDeps } from './inventory-deps';

/** Classifies a batch: expired when the expiry date is today or earlier (BR-INV-02). */
export function ClassifyBatch(expiryDate: string, today: string, nearDays: number): BatchStatus {
  const days = DaysBetween(today, expiryDate);
  if (days <= 0) return 'expired';
  return days <= nearDays ? 'near_expiry' : 'ok';
}

export function ToBatchView(row: BatchRow, today: string, nearDays: number): BatchView {
  return {
    ...row,
    status: ClassifyBatch(row.expiryDate, today, nearDays),
    daysToExpiry: DaysBetween(today, row.expiryDate),
  };
}

export class BatchService {
  constructor(private readonly deps: InventoryDeps) {}

  /** Batches of one item, earliest expiry first, each flagged ok / near_expiry / expired. */
  ListForItem(itemId: string): BatchView[] {
    const { ctx, items, batches } = this.deps;
    const today = Today(ctx);
    if (!items.FindById(itemId, today)) throw AppError.NotFound('Item not found');
    const nearDays = NearExpiryDays(ctx);
    return batches.ListForItem(itemId).map((row) => ToBatchView(row, today, nearDays));
  }
}
