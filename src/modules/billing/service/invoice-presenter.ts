import type { Actor, InvoiceDetail, InvoiceRecord, InvoiceSummary, InvoiceView, PaymentView } from '../types/billing-types';
import { BalanceOf, ReceiptNumber, type BillingDeps } from './billing-deps';

export function ToSummary(invoice: InvoiceRecord): InvoiceSummary {
  return {
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    patientId: invoice.patientId,
    visitId: invoice.visitId,
    status: invoice.status,
    totalCents: invoice.totalCents,
    paidCents: invoice.paidCents,
    refundedCents: invoice.refundedCents,
    balanceCents: BalanceOf(invoice),
  };
}

/** Patient name from PAT (audited there as a patient read). A failing PAT never breaks billing: name is null. */
export function LookupPatientName(deps: BillingDeps, actor: Actor, patientId: string): string | null {
  try {
    return deps.ports.patients.GetPatientDisplayName(patientId, {
      userId: actor.userId,
      username: actor.username,
      roleId: actor.roleId,
      sourceIp: actor.sourceIp,
      permissions: actor.permissions,
    });
  } catch (error) {
    deps.ctx.logger.Warn('billing: patient name unavailable', {
      error: error instanceof Error ? error.message : 'unknown',
    });
    return null;
  }
}

export function ToView(deps: BillingDeps, actor: Actor, invoice: InvoiceRecord): InvoiceView {
  return {
    ...invoice,
    balanceCents: BalanceOf(invoice),
    patientName: LookupPatientName(deps, actor, invoice.patientId),
  };
}

export function ToDetail(deps: BillingDeps, actor: Actor, invoice: InvoiceRecord): InvoiceDetail {
  const refundedByPayment = (paymentId: string): number => deps.refunds.SumApprovedForPayment(paymentId);
  const payments: PaymentView[] = deps.payments.ListByInvoice(invoice.id).map((payment) => ({
    ...payment,
    receiptNumber: ReceiptNumber(payment.id),
    refundedCents: refundedByPayment(payment.id),
  }));
  return { ...ToView(deps, actor, invoice), lines: deps.invoices.FindLines(invoice.id), payments };
}
