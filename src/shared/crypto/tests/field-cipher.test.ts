import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BlindIndex, CryptoError, DeriveKeys, FieldCipher } from '..';

const key = randomBytes(32);

describe('FieldCipher (AES-256-GCM, ADR-003)', () => {
  const cipher = new FieldCipher(key, 'k1');

  it('round-trips unicode text', () => {
    const envelope = cipher.Encrypt('Zoë Müller – 患者', 'patients.first_name_enc.p1');
    expect(cipher.Decrypt(envelope, 'patients.first_name_enc.p1')).toBe('Zoë Müller – 患者');
  });

  it('uses a fresh IV each time (same plaintext, different ciphertext) and the v1.<keyId> envelope', () => {
    const a = cipher.Encrypt('same', 'ctx');
    const b = cipher.Encrypt('same', 'ctx');
    expect(a).not.toBe(b);
    expect(a.startsWith('v1.k1.')).toBe(true);
    expect(a.split('.')).toHaveLength(5);
  });

  it('detects tampering with ciphertext (TC-SET-016)', () => {
    const parts = cipher.Encrypt('secret value', 'ctx').split('.');
    const original = parts[4] ?? '';
    parts[4] = (original[0] === 'A' ? 'B' : 'A') + original.slice(1);
    expect(() => cipher.Decrypt(parts.join('.'), 'ctx')).toThrow(CryptoError);
  });

  it('rejects a different AAD context (value moved to another row/column)', () => {
    const envelope = cipher.Encrypt('secret value', 'patients.first_name_enc.p1');
    expect(() => cipher.Decrypt(envelope, 'patients.first_name_enc.p2')).toThrow(CryptoError);
  });

  it('rejects a different key', () => {
    const envelope = cipher.Encrypt('secret value', 'ctx');
    expect(() => new FieldCipher(randomBytes(32)).Decrypt(envelope, 'ctx')).toThrow(CryptoError);
  });

  it('rejects malformed envelopes and bad key sizes', () => {
    expect(() => cipher.Decrypt('not-an-envelope', 'ctx')).toThrow(CryptoError);
    expect(() => new FieldCipher(Buffer.alloc(16))).toThrow(CryptoError);
  });

  it('handles nullable helpers', () => {
    expect(cipher.EncryptNullable(null, 'c')).toBeNull();
    expect(cipher.EncryptNullable('', 'c')).toBeNull();
    expect(cipher.DecryptNullable(null, 'c')).toBeNull();
    const envelope = cipher.EncryptNullable('x', 'c');
    expect(cipher.DecryptNullable(envelope, 'c')).toBe('x');
  });
});

describe('DeriveKeys / BlindIndex', () => {
  it('derives independent subkeys from one master key', () => {
    const keys = DeriveKeys(Buffer.alloc(32, 7));
    const all = [keys.phiKey, keys.blindIndexKey, keys.auditChainKey, keys.noteMacKey].map((k) =>
      k.toString('hex'),
    );
    expect(new Set(all).size).toBe(4);
    expect(DeriveKeys(Buffer.alloc(32, 7)).phiKey.equals(keys.phiKey)).toBe(true);
  });

  it('computes stable, normalized blind indexes and never exposes the plaintext', () => {
    const index = new BlindIndex(Buffer.alloc(32, 3));
    const a = index.Compute('last_name', '  MÜLLER ');
    expect(a).toBe(index.Compute('last_name', 'muller'));
    expect(a).not.toBe(index.Compute('first_name', 'muller'));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(index.ComputePrefix('last_name_prefix', 'Anderson', 3)).toBe(
      index.ComputePrefix('last_name_prefix', 'andrew', 3),
    );
  });
});
