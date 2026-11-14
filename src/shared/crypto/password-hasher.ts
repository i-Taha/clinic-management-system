import { pbkdf2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const pbkdf2Async = promisify(pbkdf2);

export const PASSWORD_HASH_PREFIX = 'pbkdf2-sha256';
const SALT_BYTES = 16;
const KEY_BYTES = 32;
/** Iterations used when verifying an unknown user so timing does not reveal account existence. */
const DUMMY_ITERATIONS = 1000;

export interface PasswordVerification {
  valid: boolean;
  /** True when the stored hash uses fewer iterations than the current setting (rehash on login, ADR-005). */
  needsRehash: boolean;
}

export interface PasswordHasherOptions {
  iterations: number;
  /** Minimum iterations allowed unless allowLowIterations is true (set only in the test environment). */
  minIterations: number;
  allowLowIterations: boolean;
}

/**
 * Password storage per human requirement "SHA-256": PBKDF2-HMAC-SHA256 with a unique random 16-byte salt per user
 * and a high iteration count. Format: pbkdf2-sha256$<iterations>$<saltB64>$<hashB64>. Never plain/unsalted SHA-256.
 */
export class PasswordHasher {
  private readonly iterations: number;

  constructor(options: PasswordHasherOptions) {
    if (!options.allowLowIterations && options.iterations < options.minIterations) {
      throw new Error(`PBKDF2 iterations must be >= ${options.minIterations} outside the test environment`);
    }
    this.iterations = options.iterations;
  }

  async Hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    const derived = await pbkdf2Async(password, salt, this.iterations, KEY_BYTES, 'sha256');
    return `${PASSWORD_HASH_PREFIX}$${this.iterations}$${salt.toString('base64')}$${derived.toString('base64')}`;
  }

  async Verify(password: string, stored: string | null | undefined): Promise<PasswordVerification> {
    const parsed = ParseHash(stored);
    if (!parsed) {
      // Timing equalization for unknown user / malformed hash: still perform a derivation.
      await pbkdf2Async(password, randomBytes(SALT_BYTES), DUMMY_ITERATIONS, KEY_BYTES, 'sha256');
      return { valid: false, needsRehash: false };
    }
    const derived = await pbkdf2Async(password, parsed.salt, parsed.iterations, parsed.hash.length, 'sha256');
    const valid = derived.length === parsed.hash.length && timingSafeEqual(derived, parsed.hash);
    return { valid, needsRehash: valid && parsed.iterations < this.iterations };
  }
}

interface ParsedHash {
  iterations: number;
  salt: Buffer;
  hash: Buffer;
}

export function ParseHash(stored: string | null | undefined): ParsedHash | null {
  if (!stored) return null;
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== PASSWORD_HASH_PREFIX) return null;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1) return null;
  const salt = Buffer.from(parts[2] ?? '', 'base64');
  const hash = Buffer.from(parts[3] ?? '', 'base64');
  if (salt.length === 0 || hash.length === 0) return null;
  return { iterations, salt, hash };
}
