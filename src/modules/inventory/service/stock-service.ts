import { AppError } from '../../../shared/http';
import type { Actor, BatchRow, BatchView, MovementRow } from '../types/inventory-types';
import type { AdjustStockInput, MovementsQuery, ReceiveBatchInput } from '../validation/stock-schemas';
import type { AlertService } from './alert-service';
import { ToBatchView } from './batch-service';
import { BuildAudit, NearExpiryDays, Today, type InventoryDeps } from './inventory-deps';

export interface PlannedPick {
  batch: BatchRow;
  quantity: number;
}

export class StockService {
  constructor(
    private readonly deps: InventoryDeps,
    private readonly alerts: AlertService,
  ) {}

  /**
   * Stock-in (US-INV-002/003): creates the batch, or tops up an existing batch of the same number when the
   * expiry date matches. Batches that are expired (expiry today or earlier) are rejected (BR-INV-02).
   */
  ReceiveStock(actor: Actor, itemId: string, input: ReceiveBatchInput): BatchView {
    const { ctx, items, batches, movements } = this.deps;
    const today = Today(ctx);
    const item = items.FindById(itemId, today);
    if (!item) throw AppError.NotFound('Item not found');
    if (item.isActive !== 1) {
      throw AppError.BusinessRule('BR-INV-08', 'Stock cannot be received for an inactive item');
    }
    if (input.expiryDate <= today) {
      throw AppError.Validation('Validation failed', {
        expiryDate: ['Expiry date must be after today; expired batches cannot be received'],
      });
    }
    const existing = batches.FindByNumber(itemId, input.batchNumber);
    if (existing && existing.expiryDate !== input.expiryDate) {
      throw AppError.Conflict('BATCH_EXPIRY_MISMATCH', 'This batch number already exists with a different expiry date');
    }
    const now = ctx.clock.NowIso();
    const batchId = existing?.id ?? ctx.ids.NewId();
    ctx.WithTransaction((db) => {
      if (existing) {
        batches.ChangeQuantity(existing.id, input.quantity);
      } else {
        batches.Insert({
          id: batchId,
          itemId,
          batchNumber: input.batchNumber,
          expiryDate: input.expiryDate,
          quantityOnHand: input.quantity,
          unitCostCents: input.unitCostCents ?? null,
          receivedAt: now,
          createdBy: actor.userId,
        });
      }
      movements.Insert({
        id: ctx.ids.NewId(),
        itemId,
        batchId,
        movementType: 'in',
        quantityDelta: input.quantity,
        reason: null,
        refType: null,
        refId: null,
        performedBy: actor.userId,
        occurredAt: now,
      });
      ctx.ports.audit.Record(
        BuildAudit(actor, 'inventory.stock.in', 'inventory_batch', batchId, `quantity +${input.quantity}`),
        db,
      );
    });
    this.alerts.Refresh();
    const saved = batches.FindById(batchId) as BatchRow;
    return ToBatchView(saved, today, NearExpiryDays(ctx));
  }

  /** Manual correction with a mandatory reason; the batch can never go below zero (BR-INV-01, BR-INV-04). */
  AdjustStock(actor: Actor, input: AdjustStockInput): BatchView {
    const { ctx, batches, movements } = this.deps;
    const batch = batches.FindById(input.batchId);
    if (!batch) throw AppError.NotFound('Batch not found');
    const now = ctx.clock.NowIso();
    ctx.WithTransaction((db) => {
      if (!batches.ChangeQuantity(batch.id, input.quantityDelta)) {
        throw AppError.BusinessRule('BR-INV-01', 'Adjustment would make stock negative');
      }
      movements.Insert({
        id: ctx.ids.NewId(),
        itemId: batch.itemId,
        batchId: batch.id,
        movementType: 'adjust',
        quantityDelta: input.quantityDelta,
        reason: input.reason,
        refType: null,
        refId: null,
        performedBy: actor.userId,
        occurredAt: now,
      });
      ctx.ports.audit.Record(
        BuildAudit(actor, 'inventory.stock.adjust', 'inventory_batch', batch.id, `quantity ${input.quantityDelta}`),
        db,
      );
    });
    this.alerts.Refresh();
    return ToBatchView(batches.FindById(batch.id) as BatchRow, Today(ctx), NearExpiryDays(ctx));
  }

  /** Ledger read (newest first). `to` is an inclusive calendar date. */
  ListMovements(query: MovementsQuery): { rows: MovementRow[]; total: number } {
    const nextDay = query.to
      ? new Date(Date.parse(`${query.to}T00:00:00Z`) + 86_400_000).toISOString()
      : undefined;
    return this.deps.movements.List({
      itemId: query.itemId,
      from: query.from ? `${query.from}T00:00:00.000Z` : undefined,
      to: nextDay,
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
    });
  }

  /**
   * FEFO plan (BR-INV-02): earliest-expiry non-expired batches first, splitting across batches when needed.
   * With `batchId` the pharmacist chose a batch: it must belong to the item, be unexpired and hold enough stock.
   * Throws EXPIRED_STOCK / INSUFFICIENT_STOCK (409, G-10). Does not change any data.
   */
  PickBatches(itemId: string, quantity: number, batchId?: string): PlannedPick[] {
    const { ctx, batches } = this.deps;
    const today = Today(ctx);
    if (batchId) return [this.PickChosenBatch(itemId, quantity, batchId, today)];
    const picks: PlannedPick[] = [];
    let remaining = quantity;
    for (const batch of batches.ListPickable(itemId, today)) {
      if (remaining === 0) break;
      const take = Math.min(batch.quantityOnHand, remaining);
      picks.push({ batch, quantity: take });
      remaining -= take;
    }
    if (remaining > 0) {
      const expired = batches.SumExpiredOnHand(itemId, today);
      if (picks.length === 0 && expired > 0) {
        throw AppError.Conflict('EXPIRED_STOCK', 'Only expired stock remains; it cannot be dispensed');
      }
      throw AppError.Conflict('INSUFFICIENT_STOCK', `Insufficient stock: ${quantity - remaining} available, ${quantity} requested`);
    }
    return picks;
  }

  private PickChosenBatch(itemId: string, quantity: number, batchId: string, today: string): PlannedPick {
    const batch = this.deps.batches.FindById(batchId);
    if (!batch || batch.itemId !== itemId) {
      throw AppError.Validation('Validation failed', { batchId: ['Batch does not belong to the prescribed item'] });
    }
    if (batch.expiryDate <= today) {
      throw AppError.Conflict('EXPIRED_STOCK', 'This batch is expired and cannot be dispensed');
    }
    if (batch.quantityOnHand < quantity) {
      throw AppError.Conflict('INSUFFICIENT_STOCK', `Insufficient stock in this batch: ${batch.quantityOnHand} available`);
    }
    return { batch, quantity };
  }
}
