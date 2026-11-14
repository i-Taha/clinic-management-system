import { AppError } from '../../../shared/http';
import type { Actor, InvoiceDetail, InvoiceRecord, PaymentRecord, PaymentView } from '../types/billing-types';
import type { RecordPaymentInput } from '../validation/billing-schemas';
import { BalanceOf, BuildAudit, ReceiptNumber, SettledStatus, type BillingDeps } from './billing-deps';
import type { IdempotencyStore } from './idempotency-store';
import { ToDetail } from './invoice-presenter';
import { DEFAULT_APPROVE_TOKEN } from './simulated-card-terminal';

export interface PaymentOutcome {
  payment: PaymentView;
  invoice: InvoiceDetail;
  /** True when an Idempotency-Key matched an earlier request and the first result is returned again. */
  replayed: boolean;
}

/** US-BIL-004, US-BIL-005: cash and SIMULATED card payments, partial payments, overpayment rejected. */
export class PaymentService {
  constructor(
    private readonly deps: BillingDeps,
    private readonly idempotency: IdempotencyStore,
  ) {}

  Record(actor: Actor, invoiceId: string, input: RecordPaymentInput, idempotencyKey: string | null): PaymentOutcome {
    const replay = this.FindReplay(actor, invoiceId, idempotencyKey);
    if (replay) return replay;
    const invoice = this.RequirePayable(invoiceId);
    const balance = BalanceOf(invoice);
    if (input.amountCents > balance) {
      throw AppError.Conflict('OVERPAYMENT', 'The payment is more than the outstanding balance', { balanceCents: balance });
    }
    const reference = input.method === 'card_simulated' ? this.AuthorizeCard(actor, invoice, input) : (input.reference ?? null);
    const payment = this.Persist(actor, invoice, input, reference);
    this.deps.ctx.Publish('PaymentRecorded', { paymentId: payment.id, invoiceId });
    if (idempotencyKey) this.idempotency.Remember(this.KeyFor(actor, invoiceId, idempotencyKey), payment.id);
    return this.Outcome(actor, invoice.id, payment, false);
  }

  private Persist(actor: Actor, invoice: InvoiceRecord, input: RecordPaymentInput, reference: string | null): PaymentRecord {
    const { ctx, invoices, payments } = this.deps;
    const now = ctx.clock.NowIso();
    const payment: PaymentRecord = {
      id: ctx.ids.NewId(),
      invoiceId: invoice.id,
      method: input.method,
      amountCents: input.amountCents,
      reference,
      isSimulated: input.method === 'card_simulated',
      receivedBy: actor.userId,
      receivedAt: now,
    };
    ctx.WithTransaction((db) => {
      payments.Insert(payment, db);
      const paidCents = invoice.paidCents + payment.amountCents;
      invoices.UpdateSettlement(
        invoice.id,
        { paidCents, refundedCents: invoice.refundedCents, status: SettledStatus(invoice.totalCents, paidCents, invoice.refundedCents) },
        now,
        db,
      );
      ctx.ports.audit.Record(
        BuildAudit(actor, 'billing.payment.record', 'payment', payment.id, `invoice ${invoice.id}; method ${payment.method}`),
        db,
      );
    });
    return payment;
  }

  /** Asks the SIMULATED terminal. A decline changes nothing but is audited as a failed attempt. */
  private AuthorizeCard(actor: Actor, invoice: InvoiceRecord, input: RecordPaymentInput): string {
    const { ctx, ports } = this.deps;
    const result = ports.terminal.Authorize({
      amountCents: input.amountCents,
      token: input.cardToken ?? DEFAULT_APPROVE_TOKEN,
      attemptId: ctx.ids.NewId(),
    });
    if (!result.approved) {
      ctx.ports.audit.Record(
        BuildAudit(actor, 'billing.payment.declined', 'invoice', invoice.id, 'simulated card declined', 'failure'),
      );
      throw new AppError(422, 'PAYMENT_DECLINED', 'The simulated card payment was declined. The balance is unchanged.');
    }
    return result.reference;
  }

  private FindReplay(actor: Actor, invoiceId: string, key: string | null): PaymentOutcome | null {
    if (!key) return null;
    const paymentId = this.idempotency.Find(this.KeyFor(actor, invoiceId, key));
    const payment = paymentId ? this.deps.payments.FindById(paymentId) : null;
    return payment ? this.Outcome(actor, invoiceId, payment, true) : null;
  }

  private Outcome(actor: Actor, invoiceId: string, payment: PaymentRecord, replayed: boolean): PaymentOutcome {
    const invoice = this.deps.invoices.FindById(invoiceId) as InvoiceRecord;
    const detail = ToDetail(this.deps, actor, invoice);
    const view = detail.payments.find((candidate) => candidate.id === payment.id) ?? {
      ...payment,
      receiptNumber: ReceiptNumber(payment.id),
      refundedCents: 0,
    };
    return { payment: view, invoice: detail, replayed };
  }

  private RequirePayable(invoiceId: string): InvoiceRecord {
    const invoice = this.deps.invoices.FindById(invoiceId);
    if (!invoice) throw AppError.NotFound('Invoice not found');
    if (invoice.status === 'draft') throw AppError.Conflict('INVALID_STATE', 'Issue the invoice before recording a payment');
    if (invoice.status === 'void') throw AppError.Conflict('INVALID_STATE', 'A void invoice cannot receive payments');
    return invoice;
  }

  private KeyFor(actor: Actor, invoiceId: string, key: string): string {
    return `${actor.userId}:${invoiceId}:${key}`;
  }
}
