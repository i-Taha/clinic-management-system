import type { Db } from '../../../shared/db';
import type { ItemCategory, ItemRow } from '../types/inventory-types';

export interface ItemWithQuantities extends ItemRow {
  availableQuantity: number;
  onHandQuantity: number;
}

export interface ItemListFilter {
  q?: string;
  category?: ItemCategory;
  lowStock?: boolean;
  activeOnly?: boolean;
  limit: number;
  offset: number;
}

export interface ItemUpdate {
  name?: string;
  category?: ItemCategory;
  unit?: string;
  reorderLevel?: number;
  isActive?: boolean;
}

const COLUMNS = `i.id AS id, i.sku AS sku, i.name AS name, i.category AS category, i.unit AS unit,
  i.reorder_level AS reorderLevel, i.is_controlled AS isControlled, i.is_active AS isActive,
  i.created_at AS createdAt, i.created_by AS createdBy, i.updated_at AS updatedAt,
  COALESCE((SELECT SUM(b.quantity_on_hand) FROM inventory_batches b
            WHERE b.item_id = i.id AND b.expiry_date > ?), 0) AS availableQuantity,
  COALESCE((SELECT SUM(b.quantity_on_hand) FROM inventory_batches b WHERE b.item_id = i.id), 0) AS onHandQuantity`;

const LOW_STOCK_SQL = 'reorderLevel > 0 AND availableQuantity <= reorderLevel';

function EscapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** SQL access for inventory_items. Every statement uses `?` parameters only. */
export class ItemRepository {
  constructor(private readonly db: Db) {}

  Insert(row: ItemRow): void {
    this.db
      .prepare(
        `INSERT INTO inventory_items (id, sku, name, category, unit, reorder_level, is_controlled, is_active,
                                      created_at, created_by, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.id,
        row.sku,
        row.name,
        row.category,
        row.unit,
        row.reorderLevel,
        row.isControlled,
        row.isActive,
        row.createdAt,
        row.createdBy,
        row.updatedAt,
      );
  }

  Update(id: string, changes: ItemUpdate, updatedAt: string): void {
    const sets: string[] = [];
    const values: Array<string | number> = [];
    const assign = (column: string, value: string | number): void => {
      sets.push(`${column} = ?`);
      values.push(value);
    };
    if (changes.name !== undefined) assign('name', changes.name);
    if (changes.category !== undefined) assign('category', changes.category);
    if (changes.unit !== undefined) assign('unit', changes.unit);
    if (changes.reorderLevel !== undefined) assign('reorder_level', changes.reorderLevel);
    if (changes.isActive !== undefined) assign('is_active', changes.isActive ? 1 : 0);
    sets.push('updated_at = ?');
    values.push(updatedAt, id);
    this.db.prepare(`UPDATE inventory_items SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  }

  FindById(id: string, today: string): ItemWithQuantities | null {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM inventory_items i WHERE i.id = ?`).get(today, id);
    return (row as ItemWithQuantities | undefined) ?? null;
  }

  ExistsBySku(sku: string): boolean {
    return this.db.prepare('SELECT 1 FROM inventory_items WHERE sku = ?').get(sku) !== undefined;
  }

  /** Duplicate rule AC-INV-001-2: same name and unit (case-insensitive), excluding `exceptId`. */
  ExistsByNameAndUnit(name: string, unit: string, exceptId: string | null): boolean {
    const row = this.db
      .prepare(
        `SELECT 1 FROM inventory_items
         WHERE lower(name) = lower(?) AND lower(unit) = lower(?) AND id <> ?`,
      )
      .get(name, unit, exceptId ?? '');
    return row !== undefined;
  }

  private BuildWhere(filter: Omit<ItemListFilter, 'limit' | 'offset'>): { sql: string; values: string[] } {
    const clauses: string[] = [];
    const values: string[] = [];
    if (filter.q) {
      clauses.push("(name LIKE ? ESCAPE '\\' OR sku LIKE ? ESCAPE '\\')");
      const pattern = `%${EscapeLike(filter.q)}%`;
      values.push(pattern, pattern);
    }
    if (filter.category) {
      clauses.push('category = ?');
      values.push(filter.category);
    }
    if (filter.activeOnly) clauses.push('isActive = 1');
    if (filter.lowStock) clauses.push(LOW_STOCK_SQL);
    return { sql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '', values };
  }

  List(filter: ItemListFilter, today: string): { rows: ItemWithQuantities[]; total: number } {
    const where = this.BuildWhere(filter);
    const inner = `SELECT ${COLUMNS} FROM inventory_items i`;
    const rows = this.db
      .prepare(`SELECT * FROM (${inner}) AS i ${where.sql} ORDER BY name COLLATE NOCASE LIMIT ? OFFSET ?`)
      .all(today, ...where.values, filter.limit, filter.offset);
    const total = this.db
      .prepare(`SELECT COUNT(*) AS n FROM (${inner}) AS i ${where.sql}`)
      .get(today, ...where.values) as { n: number };
    return { rows: rows as ItemWithQuantities[], total: total.n };
  }

  /** Active items with a reorder level whose available stock is at or below it. */
  ListLowStock(today: string): ItemWithQuantities[] {
    const where = this.BuildWhere({ activeOnly: true, lowStock: true });
    return this.db
      .prepare(`SELECT * FROM (SELECT ${COLUMNS} FROM inventory_items i) AS i ${where.sql} ORDER BY name COLLATE NOCASE`)
      .all(today) as ItemWithQuantities[];
  }

  /** Active catalogue entries for the RX drug picker. */
  Search(query: string, limit: number, today: string): ItemWithQuantities[] {
    const where = this.BuildWhere({ q: query || undefined, activeOnly: true });
    return this.db
      .prepare(
        `SELECT * FROM (SELECT ${COLUMNS} FROM inventory_items i) AS i ${where.sql}
         ORDER BY name COLLATE NOCASE LIMIT ?`,
      )
      .all(today, ...where.values, limit) as ItemWithQuantities[];
  }
}
