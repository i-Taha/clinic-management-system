/**
 * Pure money arithmetic for invoices. Integer cents and basis points only (G-29, BR-BIL-01).
 *
 * Rounding rule (BR-BIL-03): half-up to the cent. A fraction of exactly half a cent rounds up
 * (999 cents at 7.5 percent = 74.925 -> 75; 10 cents at 5 percent = 0.5 -> 1). All values are non-negative.
 * The tax rate is a placeholder (default 0) until CQ-019 is answered.
 */

export const BASIS_POINTS = 10_000;
export const MAX_TAX_RATE_BP = 10_000;

export interface TotalsInput {
  subtotalCents: number;
  taxableSubtotalCents: number;
  discountCents: number;
  taxRateBp: number;
}

export interface Totals {
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
}

/** round-half-up(numerator / denominator) for non-negative integers, without floating point. */
export function DivideHalfUp(numerator: number, denominator: number): number {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) || numerator < 0 || denominator <= 0) {
    throw new RangeError('DivideHalfUp needs a non-negative integer numerator and a positive integer denominator');
  }
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/** Tax on a taxable amount: round-half-up(amount x rateBp / 10000). */
export function CalculateTax(taxableCents: number, taxRateBp: number): number {
  if (!Number.isInteger(taxRateBp) || taxRateBp < 0 || taxRateBp > MAX_TAX_RATE_BP) {
    throw new RangeError('Tax rate must be an integer number of basis points between 0 and 10000');
  }
  return DivideHalfUp(taxableCents * taxRateBp, BASIS_POINTS);
}

/**
 * Tax is applied after the discount (BR-BIL-03). The discount is spread over taxable and non-taxable lines in
 * proportion to their share of the subtotal, so a discount never creates tax on exempt services.
 */
export function TaxableBaseAfterDiscount(input: TotalsInput): number {
  if (input.subtotalCents === 0 || input.taxableSubtotalCents === 0) return 0;
  const discountOnTaxable = DivideHalfUp(input.discountCents * input.taxableSubtotalCents, input.subtotalCents);
  return Math.max(0, input.taxableSubtotalCents - discountOnTaxable);
}

/** Full totals. The discount must already be validated (0 <= discount <= subtotal, BR-BIL-04). */
export function CalculateTotals(input: TotalsInput): Totals {
  if (input.discountCents < 0 || input.discountCents > input.subtotalCents) {
    throw new RangeError('Discount must be between 0 and the subtotal');
  }
  const taxCents = CalculateTax(TaxableBaseAfterDiscount(input), input.taxRateBp);
  return {
    subtotalCents: input.subtotalCents,
    discountCents: input.discountCents,
    taxCents,
    totalCents: input.subtotalCents - input.discountCents + taxCents,
  };
}

/** Highest discount the configured percentage allows: floor(subtotal x percent / 100). */
export function MaxDiscountCents(subtotalCents: number, maxPercent: number): number {
  return Math.floor((subtotalCents * maxPercent) / 100);
}
