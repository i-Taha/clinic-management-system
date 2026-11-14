import { createHmac } from 'node:crypto';

/** Normalizes a value for blind indexing: trim, Unicode NFKD without diacritics, lower-case, collapse spaces. */
export function NormalizeForIndex(value: string): string {
  return value.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Blind index = HMAC-SHA256(blindKey, kind + ':' + normalized value), hex.
 * Allows exact (and fixed-prefix) lookups on encrypted identifiers without exposing plaintext.
 */
export class BlindIndex {
  constructor(private readonly key: Buffer) {}

  Compute(kind: string, value: string): string {
    return createHmac('sha256', this.key)
      .update(`${kind}:${NormalizeForIndex(value)}`, 'utf8')
      .digest('hex');
  }

  /** Index of the first `length` normalized characters (used for prefix search, e.g. last-name prefix). */
  ComputePrefix(kind: string, value: string, length: number): string {
    return this.Compute(kind, NormalizeForIndex(value).slice(0, length));
  }
}
