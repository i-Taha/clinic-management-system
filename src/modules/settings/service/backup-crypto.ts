import { createCipheriv, createDecipheriv, pbkdf2, randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
import { gunzipSync, gzipSync } from 'node:zlib';

/**
 * Backup file layout (ADR-009, security-design 9):
 *   "CMSBK1" (6) | salt (16) | iv (12) | PBKDF2 iterations (uint32 BE) | AES-256-GCM ciphertext | tag (16)
 * The 38-byte header is the GCM additional authenticated data, so changing the salt, IV or iteration count is
 * detected together with any change to the payload. The payload is gzip(container).
 */
export const BACKUP_MAGIC = Buffer.from('CMSBK1', 'ascii');
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEADER_BYTES = BACKUP_MAGIC.length + SALT_BYTES + IV_BYTES + 4;
export const MIN_PRODUCTION_BACKUP_ITERATIONS = 600_000;
export const MAX_BACKUP_ITERATIONS = 10_000_000;
const MIN_TEST_ITERATIONS = 1000;

const pbkdf2Async = promisify(pbkdf2);

export type BackupCryptoFailure = 'BAD_FORMAT' | 'BAD_ITERATIONS' | 'WRONG_PASSPHRASE_OR_DAMAGED';

export class BackupCryptoError extends Error {
  constructor(
    readonly reason: BackupCryptoFailure,
    message: string,
  ) {
    super(message);
    this.name = 'BackupCryptoError';
  }
}

export interface DerivedBackupKey {
  salt: Buffer;
  iterations: number;
  key: Buffer;
}

export interface IterationPolicy {
  allowLowIterations: boolean;
  configured: number;
}

export function MinIterations(allowLow: boolean): number {
  return allowLow ? MIN_TEST_ITERATIONS : MIN_PRODUCTION_BACKUP_ITERATIONS;
}

/** Iterations used for NEW backups: the configured value, never below 600000 outside the test environment. */
export function ChooseIterations(policy: IterationPolicy): number {
  const floor = MinIterations(policy.allowLowIterations);
  return Math.min(MAX_BACKUP_ITERATIONS, Math.max(floor, policy.configured));
}

/** Async KDF so the 600k-iteration derivation does not block the event loop. */
export async function DeriveBackupKey(
  passphrase: string,
  iterations: number,
  salt: Buffer = randomBytes(SALT_BYTES),
): Promise<DerivedBackupKey> {
  const key = await pbkdf2Async(passphrase, salt, iterations, 32, 'sha256');
  return { salt, iterations, key };
}

/** Compresses and encrypts a container. Synchronous (the key is derived beforehand), so it can run inside a critical section. */
export function SealBackup(derived: DerivedBackupKey, container: Buffer): Buffer {
  const iv = randomBytes(IV_BYTES);
  const iterationBytes = Buffer.alloc(4);
  iterationBytes.writeUInt32BE(derived.iterations);
  const header = Buffer.concat([BACKUP_MAGIC, derived.salt, iv, iterationBytes]);
  const cipher = createCipheriv('aes-256-gcm', derived.key, iv);
  cipher.setAAD(header);
  const body = Buffer.concat([cipher.update(gzipSync(container)), cipher.final()]);
  return Buffer.concat([header, body, cipher.getAuthTag()]);
}

export function ParseHeader(file: Buffer): { salt: Buffer; iv: Buffer; iterations: number } {
  if (file.length < HEADER_BYTES + TAG_BYTES || !file.subarray(0, BACKUP_MAGIC.length).equals(BACKUP_MAGIC)) {
    throw new BackupCryptoError('BAD_FORMAT', 'Not a clinic backup file.');
  }
  const saltStart = BACKUP_MAGIC.length;
  return {
    salt: file.subarray(saltStart, saltStart + SALT_BYTES),
    iv: file.subarray(saltStart + SALT_BYTES, saltStart + SALT_BYTES + IV_BYTES),
    iterations: file.readUInt32BE(HEADER_BYTES - 4),
  };
}

/** Decrypts and decompresses. Wrong passphrase and tampering are indistinguishable by design (GCM tag failure). */
export async function OpenBackupFile(
  file: Buffer,
  passphrase: string,
  allowLowIterations: boolean,
): Promise<Buffer> {
  const { salt, iv, iterations } = ParseHeader(file);
  if (iterations < MinIterations(allowLowIterations) || iterations > MAX_BACKUP_ITERATIONS) {
    throw new BackupCryptoError('BAD_ITERATIONS', 'The backup uses an unsupported key-derivation setting.');
  }
  const { key } = await DeriveBackupKey(passphrase, iterations, Buffer.from(salt));
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(file.subarray(0, HEADER_BYTES));
    decipher.setAuthTag(file.subarray(file.length - TAG_BYTES));
    const compressed = Buffer.concat([
      decipher.update(file.subarray(HEADER_BYTES, file.length - TAG_BYTES)),
      decipher.final(),
    ]);
    return gunzipSync(compressed);
  } catch {
    throw new BackupCryptoError(
      'WRONG_PASSPHRASE_OR_DAMAGED',
      'Wrong passphrase, or the backup file is damaged.',
    );
  }
}
