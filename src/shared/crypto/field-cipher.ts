import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export class CryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CryptoError';
  }
}

const ENVELOPE_VERSION = 'v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;

function ToB64Url(buffer: Buffer): string {
  return buffer.toString('base64url');
}

/**
 * Field-level AES-256-GCM encryption (ADR-003). Envelope: v1.<keyId>.<iv>.<tag>.<ciphertext> (base64url).
 * The AAD context (table.column.rowId) binds ciphertext to its location, so values cannot be swapped between rows.
 */
export class FieldCipher {
  constructor(
    private readonly key: Buffer,
    private readonly keyId: string = 'k1',
  ) {
    if (key.length !== 32) throw new CryptoError('FieldCipher requires a 32-byte key');
  }

  Encrypt(plainText: string, context: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv, { authTagLength: TAG_BYTES });
    cipher.setAAD(Buffer.from(context, 'utf8'));
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [ENVELOPE_VERSION, this.keyId, ToB64Url(iv), ToB64Url(tag), ToB64Url(encrypted)].join('.');
  }

  Decrypt(envelope: string, context: string): string {
    const parts = envelope.split('.');
    if (parts.length !== 5 || parts[0] !== ENVELOPE_VERSION) throw new CryptoError('invalid envelope format');
    const [, , ivText, tagText, dataText] = parts as [string, string, string, string, string];
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(ivText, 'base64url'), {
        authTagLength: TAG_BYTES,
      });
      decipher.setAAD(Buffer.from(context, 'utf8'));
      decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
      const plain = Buffer.concat([decipher.update(Buffer.from(dataText, 'base64url')), decipher.final()]);
      return plain.toString('utf8');
    } catch {
      // Do not leak details: authentication failure covers tampering, wrong key and wrong context.
      throw new CryptoError('decryption failed (data tampered, wrong key or wrong context)');
    }
  }

  /** Convenience for nullable columns. */
  EncryptNullable(plainText: string | null | undefined, context: string): string | null {
    return plainText === null || plainText === undefined || plainText === ''
      ? null
      : this.Encrypt(plainText, context);
  }

  DecryptNullable(envelope: string | null | undefined, context: string): string | null {
    return envelope === null || envelope === undefined ? null : this.Decrypt(envelope, context);
  }
}
