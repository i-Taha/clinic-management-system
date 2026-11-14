import { AppError } from '../../../shared/http';
import type { Actor, InvoiceRecord, PaymentRecord, RefundRecord, RefundStatus } from '../types/billing-types';
import type { DecideRefundInput, RequestRefundInput } from '../validation/billing-schemas';
import { BuildAudit, SettledStatus, type BillingDeps } from './billing-deps';

export interface RefundView extends RefundRecord {
  invoiceNumber: string | null;
}

/** US-BIL-006 (BR-BIL-08): refund needs a reason, cannot exceed what was paid, and an Admin other than the requester decides. */
export class RefundService {
  constructor(private readonly deps: BillingDeps) {}

  Request(actor: Actor, paymentId: string, input: RequestRefundInput): RefundView {
    const { ctx, refunds, payments, invoices } = this.deps;
    const payment = payments.FindById(paymentId);
    if (!payment) throw AppError.NotFound('Payment not found');
    const invoice = invoices.FindById(payment.invoiceId) as InvoiceRecord;
    const refundable = payment.amountCents - refunds.SumCommittedForPayment(payment.id);
    if (input.amountCents > refundable) {
      throw AppError.BusinessRule('BR-BIL-08', 'The refund is more than the amount paid that can still be refunded');
    }
    const record: RefundRecord = {
      id: ctx.ids.NewId(),
      paymentId: payment.id,
      invoiceId: invoice.id,
      amountCents: input.amountCents,
      reason: input.reason,
      status: 'requested',
      requestedBy: actor.userId,
      requestedAt: ctx.clock.NowIso(),
      decidedBy: null,
      decidedAt: null,
      decisionNote: null,
    };
    ctx.WithTransaction((db) => {
      refunds.Insert(record, db);
      ctx.ports.audit.Record(
        BuildAudit(actor, 'billing.refund.request', 'refund', record.id, `payment ${payment.id}`),
        db,
      );
    });
    return this.ToView(record);
  }

  Approve(actor: Actor, refundId: string, input: DecideRefundInput): RefundView {
    const { ctx, refunds, invoices } = this.deps;
    const refund = this.RequireDecidable(actor, refundId);
    const payment = this.deps.payments.FindById(refund.paymentId) as PaymentRecord;
    const invoice = invoices.FindById(refund.invoiceId) as InvoiceRecord;
    if (refund.amountCents > payment.amountCents - refunds.SumApprovedForPayment(payment.id)) {
      throw AppError.BusinessRule('BR-BIL-08', 'The refund is more than the amount paid that can still be refunded');
    }
    const now = ctx.clock.NowIso();
    ctx.WithTransaction((db) => {
      refunds.Decide(refundId, { status: 'approved', decidedBy: actor.userId, decidedAt: now, note: input.note ?? null }, db);
      const refundedCents = invoice.refundedCents + refund.amountCents;
      invoices.UpdateSettlement(
        invoice.id,
        { paidCents: invoice.paidCents, refundedCents, status: SettledStatus(invoice.totalCents, invoice.paidCents, refundedCents) },
        now,
        db,
      );
      ctx.ports.audit.Record(BuildAudit(actor, 'billing.refund.approve', 'refund', refundId, `invoice ${invoice.id}`), db);
    });
    ctx.Publish('RefundApproved', { refundId, invoiceId: invoice.id });
    return this.ToView(refunds.FindById(refundId) as RefundRecord);
  }

  Reject(actor: Actor, refundId: string, input: DecideRefundInput): RefundView {
    const { ctx, refunds } = this.deps;
    this.RequireDecidable(actor, refundId);
    ctx.WithTransaction((db) => {
      refunds.Decide(
        refundId,
        { status: 'rejected', decidedBy: actor.userId, decidedAt: ctx.clock.NowIso(), note: input.note ?? null },
        db,
      );
      ctx.ports.audit.Record(BuildAudit(actor, 'billing.refund.reject', 'refund', refundId, 'refund rejected'), db);
    });
    return this.ToView(refunds.FindById(refundId) as RefundRecord);
  }

  List(actor: Actor, status: RefundStatus | undefined): RefundView[] {
    const rows = this.deps.refunds.List(status);
    this.deps.ctx.ports.audit.Record(BuildAudit(actor, 'billing.refund.list', 'refund', null, `rows: ${rows.length}`));
    return rows.map((row) => this.ToView(row));
  }

  /** Pending refund that the actor is allowed to decide: not their own request (separation of duties). */
  private RequireDecidable(actor: Actor, refundId: string): RefundRecord {
    const refund = this.deps.refunds.FindById(refundId);
    if (!refund) throw AppError.NotFound('Refund not found');
    if (refund.status !== 'requested') throw AppError.Conflict('INVALID_STATE', 'This refund has already been decided');
    if (refund.requestedBy === actor.userId) {
      this.deps.ctx.ports.audit.Record(
        BuildAudit(actor, 'billing.refund.decide', 'refund', refundId, 'requester cannot decide own refund', 'denied'),
      );
      throw new AppError(403, 'SEPARATION_OF_DUTIES', 'A refund must be decided by a different person than the requester');
    }
    return refund;
  }

  private ToView(refund: RefundRecord): RefundView {
    return { ...refund, invoiceNumber: this.deps.invoices.FindById(refund.invoiceId)?.invoiceNumber ?? null };
  }
}
