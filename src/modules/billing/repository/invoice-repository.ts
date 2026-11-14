import type { Db } from '../../../shared/db';
import type { InvoiceLineRecord, InvoiceRecord, InvoiceStatus } from '../types/billing-types';

const INVOICE_COLUMNS = `id, invoice_number AS invoiceNumber, patient_id AS patientId, visit_id AS visitId, status,
  subtotal_cents AS subtotalCents, discount_cents AS discountCents, discount_reason AS discountReason,
  tax_rate_bp AS taxRateBp, tax_cents AS taxCents, total_cents AS totalCents, paid_cents AS paidCents,
  refunded_cents AS refundedCents, issued_at AS issuedAt, voided_at AS voidedAt, void_reason AS voidReason,
  created_by AS createdBy, created_at AS createdAt, updated_at AS updatedAt`;

const LINE_COLUMNS = `id, invoice_id AS invoiceId, service_id AS serviceId, description, quantity,
  unit_price_cents AS unitPriceCents, line_total_cents AS lineTotalCents, tax_applicable AS taxApplicable`;

interface LineRow extends Omit<InvoiceLineRecord, 'taxApplicable'> {
  taxApplicable: number;
}

export interface InvoiceFilter {
  status?: InvoiceStatus;
  patientId?: string;
  from?: string;
  to?: string;
  outstanding?: boolean;
  page: number;
  pageSize: number;
}

export interface DraftTotals {
  subtotalCents: number;
  discountCents: number;
  discountReason: string | null;
  taxCents: number;
  totalCents: number;
}

/** Net amount paid (payments minus approved refunds). The balance is total minus this. */
const OUTSTANDING_CLAUSE = "status IN ('issued','partially_paid') AND total_cents > paid_cents - refunded_cents";

export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  Insert(record: InvoiceRecord, handle: Db = this.db): void {
    handle
      .prepare(
        `INSERT INTO invoices (id, invoice_number, patient_id, visit_id, status, subtotal_cents, discount_cents,
           discount_reason, tax_rate_bp, tax_cents, total_cents, paid_cents, refunded_cents, issued_at, voided_at,
           void_reason, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.id,
        record.invoiceNumber,
        record.patientId,
        record.visitId,
        record.status,
        record.subtotalCents,
        record.discountCents,
        record.discountReason,
        record.taxRateBp,
        record.taxCents,
        record.totalCents,
        record.paidCents,
        record.refundedCents,
        record.issuedAt,
        record.voidedAt,
        record.voidReason,
        record.createdBy,
        record.createdAt,
        record.updatedAt,
      );
  }

  ReplaceLines(invoiceId: string, lines: InvoiceLineRecord[], handle: Db = this.db): void {
    handle.prepare('DELETE FROM invoice_lines WHERE invoice_id = ?').run(invoiceId);
    const insert = handle.prepare(
      `INSERT INTO invoice_lines (id, invoice_id, service_id, description, quantity, unit_price_cents,
         line_total_cents, tax_applicable) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const line of lines) {
      insert.run(
        line.id,
        invoiceId,
        line.serviceId,
        line.description,
        line.quantity,
        line.unitPriceCents,
        line.lineTotalCents,
        line.taxApplicable ? 1 : 0,
      );
    }
  }

  UpdateDraftTotals(id: string, totals: DraftTotals, now: string, handle: Db = this.db): void {
    handle
      .prepare(
        `UPDATE invoices SET subtotal_cents = ?, discount_cents = ?, discount_reason = ?, tax_cents = ?,
           total_cents = ?, updated_at = ? WHERE id = ? AND status = 'draft'`,
      )
      .run(
        totals.subtotalCents,
        totals.discountCents,
        totals.discountReason,
        totals.taxCents,
        totals.totalCents,
        now,
        id,
      );
  }

  MarkIssued(id: string, now: string, handle: Db = this.db): void {
    handle
      .prepare("UPDATE invoices SET status = 'issued', issued_at = ?, updated_at = ? WHERE id = ? AND status = 'draft'")
      .run(now, now, id);
  }

  MarkVoid(id: string, reason: string, now: string, handle: Db = this.db): void {
    handle
      .prepare("UPDATE invoices SET status = 'void', voided_at = ?, void_reason = ?, updated_at = ? WHERE id = ?")
      .run(now, reason, now, id);
  }

  UpdateSettlement(
    id: string,
    settlement: { paidCents: number; refundedCents: number; status: InvoiceStatus },
    now: string,
    handle: Db = this.db,
  ): void {
    handle
      .prepare('UPDATE invoices SET paid_cents = ?, refunded_cents = ?, status = ?, updated_at = ? WHERE id = ?')
      .run(settlement.paidCents, settlement.refundedCents, settlement.status, now, id);
  }

  FindById(id: string, handle: Db = this.db): InvoiceRecord | null {
    const row = handle.prepare(`SELECT ${INVOICE_COLUMNS} FROM invoices WHERE id = ?`).get(id) as
      | InvoiceRecord
      | undefined;
    return row ?? null;
  }

  FindLines(invoiceId: string, handle: Db = this.db): InvoiceLineRecord[] {
    const rows = handle
      .prepare(`SELECT ${LINE_COLUMNS} FROM invoice_lines WHERE invoice_id = ? ORDER BY rowid`)
      .all(invoiceId) as LineRow[];
    return rows.map((row) => ({ ...row, taxApplicable: row.taxApplicable === 1 }));
  }

  /** The invoice that blocks a second one for the visit: any invoice that is not void (BR-BIL-02). */
  FindActiveByVisit(visitId: string, handle: Db = this.db): InvoiceRecord | null {
    const row = handle
      .prepare(`SELECT ${INVOICE_COLUMNS} FROM invoices WHERE visit_id = ? AND status <> 'void' LIMIT 1`)
      .get(visitId) as InvoiceRecord | undefined;
    return row ?? null;
  }

  List(filter: InvoiceFilter): { rows: InvoiceRecord[]; total: number } {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (filter.status) {
      where.push('status = ?');
      params.push(filter.status);
    }
    if (filter.patientId) {
      where.push('patient_id = ?');
      params.push(filter.patientId);
    }
    if (filter.from) {
      where.push('created_at >= ?');
      params.push(filter.from);
    }
    if (filter.to) {
      where.push('created_at < ?');
      params.push(filter.to);
    }
    if (filter.outstanding) where.push(OUTSTANDING_CLAUSE);
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const total = (this.db.prepare(`SELECT COUNT(*) AS n FROM invoices ${clause}`).get(...params) as { n: number }).n;
    const rows = this.db
      .prepare(`SELECT ${INVOICE_COLUMNS} FROM invoices ${clause} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`)
      .all(...params, filter.pageSize, (filter.page - 1) * filter.pageSize) as InvoiceRecord[];
    return { rows, total };
  }

  ListOutstanding(): InvoiceRecord[] {
    return this.db
      .prepare(`SELECT ${INVOICE_COLUMNS} FROM invoices WHERE ${OUTSTANDING_CLAUSE} ORDER BY issued_at, rowid`)
      .all() as InvoiceRecord[];
  }
}
