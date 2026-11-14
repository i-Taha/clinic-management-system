import { createHmac, timingSafeEqual } from 'node:crypto';

/** HMAC-SHA256 (hex) of the plaintext note body with the derived note-MAC key (security-design 5, `note-mac-v1`). */
export function ComputeNoteMac(noteMacKey: Buffer, body: string): string {
  return createHmac('sha256', noteMacKey).update(body, 'utf8').digest('hex');
}

/** Constant-time comparison of the stored MAC with the one recomputed from the decrypted body. */
export function VerifyNoteMac(noteMacKey: Buffer, body: string, storedMac: string | null): boolean {
  if (!storedMac) return false;
  const expected = Buffer.from(ComputeNoteMac(noteMacKey, body), 'hex');
  const actual = Buffer.from(storedMac, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
