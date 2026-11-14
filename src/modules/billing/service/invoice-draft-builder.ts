import { AppError } from '../../../shared/http';
import type { DraftTotals } from '../repository/invoice-repository';
import type { InvoiceLineRecord } from '../types/billing-types';
import type { LineInput } from '../validation/billing-schemas';
import type { BillingDeps } from './billing-deps';
import { CalculateTotals, MaxDiscountCents } from './tax-calculator';

/** Turns requested lines into priced lines. Prices and descriptions are copied (snapshot) from the catalogue. */
export function ResolveLines(deps: BillingDeps, invoiceId: string, inputs: LineInput[]): InvoiceLineRecord[] {
  return inputs.map((input, index) => {
    const service = deps.services.FindById(input.serviceId);
    if (!service || !service.isActive) {
      throw AppError.Validation('Validation failed', {
        [`lines.${index}.serviceId`]: ['Choose an active service from the catalogue'],
      });
    }
    return {
      id: deps.ctx.ids.NewId(),
      invoiceId,
      serviceId: service.id,
      description: service.name,
      quantity: input.quantity,
      unitPriceCents: service.priceCents,
      lineTotalCents: service.priceCents * input.quantity,
      taxApplicable: service.taxApplicable,
    };
  });
}

export interface DiscountRequest {
  discountCents: number;
  discountReason: string | null;
}

/**
 * Totals for a draft. Enforces BR-BIL-04 (discount <= subtotal, so the total is never negative) and the
 * configurable discount limit; a discount needs a reason (the database also checks this).
 */
export function ComputeDraftTotals(
  lines: InvoiceLineRecord[],
  discount: DiscountRequest,
  taxRateBp: number,
  maxDiscountPercent: number,
): DraftTotals {
  const subtotalCents = lines.reduce((sum, line) => sum + line.lineTotalCents, 0);
  const taxableSubtotalCents = lines.filter((line) => line.taxApplicable).reduce((sum, line) => sum + line.lineTotalCents, 0);
  if (discount.discountCents > subtotalCents) {
    throw AppError.BusinessRule('BR-BIL-04', 'The discount cannot be greater than the subtotal');
  }
  if (discount.discountCents > MaxDiscountCents(subtotalCents, maxDiscountPercent)) {
    throw AppError.BusinessRule(
      'DISCOUNT_LIMIT',
      `The discount is above the allowed maximum of ${maxDiscountPercent} percent`,
    );
  }
  if (discount.discountCents > 0 && !discount.discountReason) {
    throw AppError.Validation('Validation failed', { discountReason: ['A reason is required for a discount'] });
  }
  const totals = CalculateTotals({
    subtotalCents,
    taxableSubtotalCents,
    discountCents: discount.discountCents,
    taxRateBp,
  });
  return {
    ...totals,
    discountReason: discount.discountCents > 0 ? discount.discountReason : null,
  };
}
