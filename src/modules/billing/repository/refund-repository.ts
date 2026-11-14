import type { Db } from '../../../shared/db';
import type { RefundRecord, RefundStatus } from '../types/billing-types';

const COLUMNS = `id, payment_id AS paymentId, invoice_id AS invoiceId, amount_cents AS amountCents, reason, status,
  requested_by AS requestedBy, requested_at AS requestedAt, decided_by AS decidedBy, decided_at AS decidedAt,
  decision_note AS decisionNote`;

export class RefundRepository {
  constructor(private readonly db: Db) {}

  Insert(record: RefundRecord, handle: Db = this.db): void {
    handle
      .prepare(
        `INSERT INTO refunds (id, payment_id, invoice_id, amount_cents, reason, status, requested_by, requested_at)
         VALUES (?, ?, ?, ?, ?, 'requested', ?, ?)`,
      )
      .run(
        record.id,
        record.paymentId,
        record.invoiceId,
        record.amountCents,
        record.reason,
        record.requestedBy,
        record.requestedAt,
      );
  }

  Decide(
    id: string,
    decision: { status: 'approved' | 'rejected'; decidedBy: string; decidedAt: string; note: string | null },
    handle: Db = this.db,
  ): void {
    handle
      .prepare(
        `UPDATE refunds SET status = ?, decided_by = ?, decided_at = ?, decision_note = ?
         WHERE id = ? AND status = 'requested'`,
      )
      .run(decision.status, decision.decidedBy, decision.decidedAt, decision.note, id);
  }

  FindById(id: string, handle: Db = this.db): RefundRecord | null {
    const row = handle.prepare(`SELECT ${COLUMNS} FROM refunds WHERE id = ?`).get(id) as RefundRecord | undefined;
    return row ?? null;
  }

  List(status: RefundStatus | undefined): RefundRecord[] {
    const clause = status ? 'WHERE status = ?' : '';
    const params = status ? [status] : [];
    return this.db
      .prepare(`SELECT ${COLUMNS} FROM refunds ${clause} ORDER BY requested_at DESC, rowid DESC`)
      .all(...params) as RefundRecord[];
  }

  /** Amount of the payment already refunded or reserved by a pending request (rejected ones free it again). */
  SumCommittedForPayment(paymentId: string, handle: Db = this.db): number {
    return (
      handle
        .prepare(
          "SELECT COALESCE(SUM(amount_cents), 0) AS n FROM refunds WHERE payment_id = ? AND status IN ('requested','approved')",
        )
        .get(paymentId) as { n: number }
    ).n;
  }

  SumApprovedForPayment(paymentId: string, handle: Db = this.db): number {
    return (
      handle
        .prepare("SELECT COALESCE(SUM(amount_cents), 0) AS n FROM refunds WHERE payment_id = ? AND status = 'approved'")
        .get(paymentId) as { n: number }
    ).n;
  }
}
