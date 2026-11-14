import type { AuditEventInput } from '../../../shared/contracts';
import { AppError, ErrorCode } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { InvoiceRepository } from '../repository/invoice-repository';
import type { PaymentRepository } from '../repository/payment-repository';
import type { RefundRepository } from '../repository/refund-repository';
import type { ServiceRepository } from '../repository/service-repository';
import type { Actor, InvoiceRecord, InvoiceStatus } from '../types/billing-types';
import type { BillingExternalPorts } from '../types/ports';
import { MAX_TAX_RATE_BP } from './tax-calculator';

/** Everything the services share: the module context, repositories and the ports to other modules. */
export interface BillingDeps {
  ctx: ModuleContext;
  services: ServiceRepository;
  invoices: InvoiceRepository;
  payments: PaymentRepository;
  refunds: RefundRepository;
  ports: BillingExternalPorts;
}

export const TAX_RATE_SETTING_KEY = 'billing.taxRateBp';
export const MAX_DISCOUNT_SETTING_KEY = 'billing.maxDiscountPercent';
/** Documented defaults used when SET is unavailable or holds an invalid value (CQ-019 open: tax stays 0). */
export const DEFAULT_TAX_RATE_BP = 0;
export const DEFAULT_MAX_DISCOUNT_PERCENT = 100;

function ReadIntegerSetting(ctx: ModuleContext, key: string, fallback: number, min: number, max: number): number {
  try {
    const value = ctx.ports.settings.GetSettingOr<number>(key, fallback);
    if (typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max) return value;
  } catch (error) {
    ctx.logger.Warn('billing: settings unavailable, using default', {
      key,
      error: error instanceof Error ? error.message : 'unknown',
    });
  }
  return fallback;
}

/** Tax rate for NEW invoices in basis points; an invoice keeps the rate it was created with. */
export function CurrentTaxRateBp(ctx: ModuleContext): number {
  return ReadIntegerSetting(ctx, TAX_RATE_SETTING_KEY, DEFAULT_TAX_RATE_BP, 0, MAX_TAX_RATE_BP);
}

export function MaxDiscountPercent(ctx: ModuleContext): number {
  return ReadIntegerSetting(ctx, MAX_DISCOUNT_SETTING_KEY, DEFAULT_MAX_DISCOUNT_PERCENT, 0, 100);
}

/** Amount still owed: total minus what was paid and not refunded. */
export function BalanceOf(invoice: Pick<InvoiceRecord, 'totalCents' | 'paidCents' | 'refundedCents'>): number {
  return Math.max(0, invoice.totalCents - (invoice.paidCents - invoice.refundedCents));
}

/** Status after a payment or refund, from the net amount received (BR-BIL-07). */
export function SettledStatus(totalCents: number, paidCents: number, refundedCents: number): InvoiceStatus {
  const net = paidCents - refundedCents;
  if (net <= 0) return 'issued';
  return net >= totalCents ? 'paid' : 'partially_paid';
}

export function ReceiptNumber(paymentId: string): string {
  return `RCT-${paymentId.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

export function UnavailableError(what: string): AppError {
  return new AppError(503, ErrorCode.MODULE_DEGRADED, `${what} is currently unavailable`);
}

/** Builds a PHI-free audit event (IDs and field names only, G-06). */
export function BuildAudit(
  actor: Pick<Actor, 'userId' | 'username' | 'roleId' | 'sourceIp'>,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  outcome: AuditEventInput['outcome'] = 'success',
): AuditEventInput {
  return {
    action,
    entityType,
    entityId,
    outcome,
    summary,
    userId: actor.userId,
    username: actor.username,
    roleId: actor.roleId,
    sourceIp: actor.sourceIp,
  };
}
