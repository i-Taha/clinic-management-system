/**
 * Splits an integer amount over weights so the parts always add up to the amount (largest remainder method).
 * Used to attribute one payment or refund to the lines of its invoice without losing or inventing a cent.
 */
export function AllocateCents(amountCents: number, weights: readonly number[]): number[] {
  if (weights.length === 0) return [];
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  if (totalWeight <= 0) return weights.map((_, index) => (index === 0 ? amountCents : 0));
  const parts = weights.map((weight) => Math.floor((amountCents * weight) / totalWeight));
  let remainder = amountCents - parts.reduce((sum, part) => sum + part, 0);
  const order = weights
    .map((weight, index) => ({ index, fraction: (amountCents * weight) % totalWeight }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index);
  for (const { index } of order) {
    if (remainder <= 0) break;
    parts[index] = (parts[index] ?? 0) + 1;
    remainder -= 1;
  }
  return parts;
}
