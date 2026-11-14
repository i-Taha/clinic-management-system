import type { Db } from '../../../shared/db';
import type { BatchRow } from '../types/inventory-types';

const COLUMNS = `b.id AS id, b.item_id AS itemId, b.batch_number AS batchNumber, b.expiry_date AS expiryDate,
  b.quantity_on_hand AS quantityOnHand, b.unit_cost_cents AS unitCostCents, b.received_at AS receivedAt,
  b.created_by AS createdBy`;

export interface ExpiringBatchRow extends BatchRow {
  itemName: string;
}

/** SQL access for inventory_batches. Every statement uses `?` parameters only. */
export class BatchRepository {
  constructor(private readonly db: Db) {}

  Insert(row: BatchRow): void {
    this.db
      .prepare(
        `INSERT INTO inventory_batches (id, item_id, batch_number, expiry_date, quantity_on_hand,
                                        unit_cost_cents, received_at, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.id,
        row.itemId,
        row.batchNumber,
        row.expiryDate,
        row.quantityOnHand,
        row.unitCostCents,
        row.receivedAt,
        row.createdBy,
      );
  }

  FindById(id: string): BatchRow | null {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM inventory_batches b WHERE b.id = ?`).get(id);
    return (row as BatchRow | undefined) ?? null;
  }

  FindByNumber(itemId: string, batchNumber: string): BatchRow | null {
    const row = this.db
      .prepare(`SELECT ${COLUMNS} FROM inventory_batches b WHERE b.item_id = ? AND b.batch_number = ?`)
      .get(itemId, batchNumber);
    return (row as BatchRow | undefined) ?? null;
  }

  ListForItem(itemId: string): BatchRow[] {
    return this.db
      .prepare(
        `SELECT ${COLUMNS} FROM inventory_batches b WHERE b.item_id = ?
         ORDER BY b.expiry_date ASC, b.received_at ASC, b.id ASC`,
      )
      .all(itemId) as BatchRow[];
  }

  /** FEFO candidates: non-expired batches with stock, earliest expiry first (BR-INV-02). */
  ListPickable(itemId: string, today: string): BatchRow[] {
    return this.db
      .prepare(
        `SELECT ${COLUMNS} FROM inventory_batches b
         WHERE b.item_id = ? AND b.quantity_on_hand > 0 AND b.expiry_date > ?
         ORDER BY b.expiry_date ASC, b.received_at ASC, b.id ASC`,
      )
      .all(itemId, today) as BatchRow[];
  }

  SumExpiredOnHand(itemId: string, today: string): number {
    const row = this.db
      .prepare(
        `SELECT COALESCE(SUM(quantity_on_hand), 0) AS n FROM inventory_batches
         WHERE item_id = ? AND expiry_date <= ?`,
      )
      .get(itemId, today) as { n: number };
    return row.n;
  }

  /** Increases (or decreases, when negative) the batch. Returns false when the guard `quantity >= 0` would fail. */
  ChangeQuantity(id: string, delta: number): boolean {
    const result = this.db
      .prepare(
        `UPDATE inventory_batches SET quantity_on_hand = quantity_on_hand + ?
         WHERE id = ? AND quantity_on_hand + ? >= 0`,
      )
      .run(delta, id, delta);
    return result.changes === 1;
  }

  /** Batches with stock whose expiry date is on or before `untilDate` (expired and near-expiry), active items only. */
  ListExpiringUntil(untilDate: string): ExpiringBatchRow[] {
    return this.db
      .prepare(
        `SELECT ${COLUMNS}, i.name AS itemName FROM inventory_batches b
         JOIN inventory_items i ON i.id = b.item_id
         WHERE i.is_active = 1 AND b.quantity_on_hand > 0 AND b.expiry_date <= ?
         ORDER BY b.expiry_date ASC, i.name COLLATE NOCASE ASC`,
      )
      .all(untilDate) as ExpiringBatchRow[];
  }
}
