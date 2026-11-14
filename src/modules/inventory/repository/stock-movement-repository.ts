import type { Db } from '../../../shared/db';
import type { MovementRow } from '../types/inventory-types';

const COLUMNS = `id, item_id AS itemId, batch_id AS batchId, movement_type AS movementType,
  quantity_delta AS quantityDelta, reason, ref_type AS refType, ref_id AS refId,
  performed_by AS performedBy, occurred_at AS occurredAt`;

export interface MovementFilter {
  itemId?: string;
  from?: string;
  to?: string;
  limit: number;
  offset: number;
}

/**
 * SQL access for stock_movements. The ledger is append-only (US-INV-003): this class has no update or delete.
 */
export class StockMovementRepository {
  constructor(private readonly db: Db) {}

  Insert(row: MovementRow): void {
    this.db
      .prepare(
        `INSERT INTO stock_movements (id, item_id, batch_id, movement_type, quantity_delta, reason,
                                      ref_type, ref_id, performed_by, occurred_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.id,
        row.itemId,
        row.batchId,
        row.movementType,
        row.quantityDelta,
        row.reason,
        row.refType,
        row.refId,
        row.performedBy,
        row.occurredAt,
      );
  }

  private BuildWhere(filter: MovementFilter): { sql: string; values: string[] } {
    const clauses: string[] = [];
    const values: string[] = [];
    if (filter.itemId) {
      clauses.push('item_id = ?');
      values.push(filter.itemId);
    }
    if (filter.from) {
      clauses.push('occurred_at >= ?');
      values.push(filter.from);
    }
    if (filter.to) {
      clauses.push('occurred_at < ?');
      values.push(filter.to);
    }
    return { sql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '', values };
  }

  List(filter: MovementFilter): { rows: MovementRow[]; total: number } {
    const where = this.BuildWhere(filter);
    const rows = this.db
      .prepare(
        `SELECT ${COLUMNS} FROM stock_movements ${where.sql} ORDER BY occurred_at DESC, id DESC LIMIT ? OFFSET ?`,
      )
      .all(...where.values, filter.limit, filter.offset) as MovementRow[];
    const total = this.db.prepare(`SELECT COUNT(*) AS n FROM stock_movements ${where.sql}`).get(...where.values) as {
      n: number;
    };
    return { rows, total: total.n };
  }
}
