import type { Db } from '../../../shared/db';
import type { ServiceRecord } from '../types/billing-types';

const COLUMNS = `id, code, name, price_cents AS priceCents, tax_applicable AS taxApplicable,
  is_active AS isActive, created_at AS createdAt, updated_at AS updatedAt`;

interface ServiceRow extends Omit<ServiceRecord, 'taxApplicable' | 'isActive'> {
  taxApplicable: number;
  isActive: number;
}

function ToRecord(row: ServiceRow): ServiceRecord {
  return { ...row, taxApplicable: row.taxApplicable === 1, isActive: row.isActive === 1 };
}

export interface ServiceListFilter {
  q?: string;
  activeOnly: boolean;
  page: number;
  pageSize: number;
}

export interface ServiceChanges {
  name?: string;
  priceCents?: number;
  taxApplicable?: boolean;
  isActive?: boolean;
}

export class ServiceRepository {
  constructor(private readonly db: Db) {}

  Insert(record: ServiceRecord, handle: Db = this.db): void {
    handle
      .prepare(
        `INSERT INTO services (id, code, name, price_cents, tax_applicable, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.id,
        record.code,
        record.name,
        record.priceCents,
        record.taxApplicable ? 1 : 0,
        record.isActive ? 1 : 0,
        record.createdAt,
        record.updatedAt,
      );
  }

  Update(id: string, changes: ServiceChanges, now: string, handle: Db = this.db): void {
    handle
      .prepare(
        `UPDATE services SET name = COALESCE(?, name), price_cents = COALESCE(?, price_cents),
           tax_applicable = COALESCE(?, tax_applicable), is_active = COALESCE(?, is_active), updated_at = ?
         WHERE id = ?`,
      )
      .run(
        changes.name ?? null,
        changes.priceCents ?? null,
        changes.taxApplicable === undefined ? null : changes.taxApplicable ? 1 : 0,
        changes.isActive === undefined ? null : changes.isActive ? 1 : 0,
        now,
        id,
      );
  }

  FindById(id: string): ServiceRecord | null {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM services WHERE id = ?`).get(id) as ServiceRow | undefined;
    return row ? ToRecord(row) : null;
  }

  CodeExists(code: string): boolean {
    return this.db.prepare('SELECT 1 FROM services WHERE code = ?').get(code) !== undefined;
  }

  List(filter: ServiceListFilter): { rows: ServiceRecord[]; total: number } {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (filter.activeOnly) where.push('is_active = 1');
    if (filter.q) {
      where.push("(code LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\')");
      const pattern = `%${filter.q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
      params.push(pattern, pattern);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const total = (this.db.prepare(`SELECT COUNT(*) AS n FROM services ${clause}`).get(...params) as { n: number }).n;
    const rows = this.db
      .prepare(`SELECT ${COLUMNS} FROM services ${clause} ORDER BY code LIMIT ? OFFSET ?`)
      .all(...params, filter.pageSize, (filter.page - 1) * filter.pageSize) as ServiceRow[];
    return { rows: rows.map(ToRecord), total };
  }
}
