import type { Db } from '../../../shared/db';
import type { DispensationRow } from '../types/inventory-types';

const COLUMNS = `id, prescription_line_id AS prescriptionLineId, batch_id AS batchId,
  stock_movement_id AS stockMovementId, quantity, dispensed_by AS dispensedBy, dispensed_at AS dispensedAt`;

/** SQL access for dispensations (append-only; the DB trigger blocks expired batches as a backstop, G-10). */
export class DispensationRepository {
  constructor(private readonly db: Db) {}

  Insert(row: DispensationRow): void {
    this.db
      .prepare(
        `INSERT INTO dispensations (id, prescription_line_id, batch_id, stock_movement_id, quantity,
                                    dispensed_by, dispensed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.id,
        row.prescriptionLineId,
        row.batchId,
        row.stockMovementId,
        row.quantity,
        row.dispensedBy,
        row.dispensedAt,
      );
  }

  FindById(id: string): DispensationRow | null {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM dispensations WHERE id = ?`).get(id);
    return (row as DispensationRow | undefined) ?? null;
  }
}
