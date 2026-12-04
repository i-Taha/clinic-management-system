import { describe, expect, it } from 'vitest';
import {
  CalculateTax,
  CalculateTotals,
  DivideHalfUp,
  MaxDiscountCents,
  TaxableBaseAfterDiscount,
} from '../service/tax-calculator';

describe('DivideHalfUp (rounding rule, BR-BIL-03)', () => {
  it.each([
    [0, 10, 0],
    [4, 10, 0],
    [5, 10, 1],
    [6, 10, 1],
    [14, 10, 1],
    [15, 10, 2],
    [1, 2, 1],
    [1, 3, 0],
    [2, 3, 1],
  ])('%i / %i rounds half up to %i', (numerator, denominator, expected) => {
    expect(DivideHalfUp(numerator, denominator)).toBe(expected);
  });

  it('rejects negative, fractional or zero-denominator input', () => {
    expect(() => DivideHalfUp(-1, 10)).toThrow(RangeError);
    expect(() => DivideHalfUp(1.5, 10)).toThrow(RangeError);
    expect(() => DivideHalfUp(1, 0)).toThrow(RangeError);
  });
});

describe('CalculateTax', () => {
  it('is 0 when the rate is 0 (TC-BIL-012 boundary, TC-BIL-028)', () => {
    expect(CalculateTax(123_456, 0)).toBe(0);
  });

  it('matches the data.json tax case: 8.25 percent of 10000 is 825', () => {
    expect(CalculateTax(10_000, 825)).toBe(825);
  });

  it('matches the data.json rounding case: 7.5 percent of 999 (74.925) is 75 (TC-BIL-013)', () => {
    expect(CalculateTax(999, 750)).toBe(75);
  });

  it('rounds an exact half cent up (10 cents at 5 percent = 0.5 -> 1)', () => {
    expect(CalculateTax(10, 500)).toBe(1);
  });

  it('rounds just below half down (9 cents at 5 percent = 0.45 -> 0)', () => {
    expect(CalculateTax(9, 500)).toBe(0);
  });

  it('accepts the 100 percent boundary and rejects 100.01 percent or negative rates', () => {
    expect(CalculateTax(250, 10_000)).toBe(250);
    expect(() => CalculateTax(250, 10_001)).toThrow(RangeError);
    expect(() => CalculateTax(250, -1)).toThrow(RangeError);
    expect(() => CalculateTax(250, 8.25)).toThrow(RangeError);
  });

  it('stays exact for the largest price (100 000 000 cents x 999)', () => {
    expect(CalculateTax(99_900_000_000, 825)).toBe(8_241_750_000);
  });
});

describe('CalculateTotals', () => {
  it('data.json tax case: subtotal 10000 + tax 825 = 10825', () => {
    expect(CalculateTotals({ subtotalCents: 10_000, taxableSubtotalCents: 10_000, discountCents: 0, taxRateBp: 825 })).toEqual({
      subtotalCents: 10_000,
      discountCents: 0,
      taxCents: 825,
      totalCents: 10_825,
    });
  });

  it('applies tax after the discount (BR-BIL-03)', () => {
    const totals = CalculateTotals({ subtotalCents: 10_000, taxableSubtotalCents: 10_000, discountCents: 1_000, taxRateBp: 1_000 });
    expect(totals).toMatchObject({ taxCents: 900, totalCents: 9_900 });
  });

  it('a 100 percent discount gives total 0 and no tax (TC-BIL-011)', () => {
    expect(CalculateTotals({ subtotalCents: 6_500, taxableSubtotalCents: 1_500, discountCents: 6_500, taxRateBp: 825 })).toMatchObject({
      taxCents: 0,
      totalCents: 0,
    });
  });

  it('adds no tax when the rate is 0', () => {
    expect(CalculateTotals({ subtotalCents: 6_500, taxableSubtotalCents: 6_500, discountCents: 0, taxRateBp: 0 }).totalCents).toBe(6_500);
  });

  it('taxes only taxable lines', () => {
    expect(CalculateTotals({ subtotalCents: 6_500, taxableSubtotalCents: 1_500, discountCents: 0, taxRateBp: 1_000 })).toMatchObject({
      taxCents: 150,
      totalCents: 6_650,
    });
  });

  it('rejects a discount above the subtotal or negative', () => {
    expect(() => CalculateTotals({ subtotalCents: 100, taxableSubtotalCents: 0, discountCents: 101, taxRateBp: 0 })).toThrow(RangeError);
    expect(() => CalculateTotals({ subtotalCents: 100, taxableSubtotalCents: 0, discountCents: -1, taxRateBp: 0 })).toThrow(RangeError);
  });

  it('handles an empty invoice', () => {
    expect(CalculateTotals({ subtotalCents: 0, taxableSubtotalCents: 0, discountCents: 0, taxRateBp: 825 }).totalCents).toBe(0);
  });
});

describe('TaxableBaseAfterDiscount', () => {
  it('spreads the discount in proportion to the taxable share', () => {
    expect(TaxableBaseAfterDiscount({ subtotalCents: 1_000, taxableSubtotalCents: 400, discountCents: 100, taxRateBp: 0 })).toBe(360);
  });

  it('is 0 when nothing is taxable', () => {
    expect(TaxableBaseAfterDiscount({ subtotalCents: 1_000, taxableSubtotalCents: 0, discountCents: 100, taxRateBp: 0 })).toBe(0);
  });
});

describe('MaxDiscountCents', () => {
  it.each([
    [10_000, 100, 10_000],
    [10_000, 0, 0],
    [10_000, 10, 1_000],
    [999, 10, 99],
    [0, 50, 0],
  ])('subtotal %i at %i percent allows %i cents', (subtotal, percent, expected) => {
    expect(MaxDiscountCents(subtotal, percent)).toBe(expected);
  });
});
