/**
 * Card data must never enter the system (G-34, BR-BIL-05). Free-text fields are scanned for sequences of
 * 13-19 digits (single spaces or dashes allowed between digits) that pass the Luhn check.
 */
const MIN_PAN = 13;
const MAX_PAN = 19;

export function PassesLuhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let value = digits.charCodeAt(index) - 48;
    if (double) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Digit runs of at least 13 digits; a single space or dash between digits does not break a run. */
function DigitRuns(text: string): string[] {
  const runs: string[] = [];
  let current = '';
  for (let index = 0; index <= text.length; index += 1) {
    const char = text.charAt(index);
    const isDigit = char >= '0' && char <= '9';
    const isSeparator = (char === ' ' || char === '-') && current !== '' && /\d/.test(text.charAt(index + 1));
    if (isDigit) current += char;
    else if (!isSeparator) {
      if (current.length >= MIN_PAN) runs.push(current);
      current = '';
    }
  }
  return runs;
}

/** True when a run of 13-19 digits (a possible card number) is Luhn-valid. Longer runs are not card numbers. */
export function ContainsPanLike(text: string): boolean {
  return DigitRuns(text).some((digits) => digits.length <= MAX_PAN && PassesLuhn(digits));
}
