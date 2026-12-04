import { describe, expect, it } from 'vitest';
import { ParseHash, PasswordHasher } from '..';

const testHasher = new PasswordHasher({ iterations: 1000, minIterations: 600_000, allowLowIterations: true });

describe('PasswordHasher (PBKDF2-HMAC-SHA256, ADR-005)', () => {
  it('produces pbkdf2-sha256$iterations$salt$hash with a 16-byte salt and 32-byte hash (TC-SEC-009)', async () => {
    const stored = await testHasher.Hash('Correct Horse 9!');
    const parsed = ParseHash(stored);
    expect(stored.startsWith('pbkdf2-sha256$1000$')).toBe(true);
    expect(parsed?.salt.length).toBe(16);
    expect(parsed?.hash.length).toBe(32);
    expect(stored).not.toContain('Correct Horse');
  });

  it('uses a unique salt per hash', async () => {
    const [a, b] = await Promise.all([testHasher.Hash('same-password'), testHasher.Hash('same-password')]);
    expect(a).not.toBe(b);
  });

  it('verifies correct and rejects wrong passwords', async () => {
    const stored = await testHasher.Hash('Right-Password-1');
    expect((await testHasher.Verify('Right-Password-1', stored)).valid).toBe(true);
    expect((await testHasher.Verify('Wrong-Password-1', stored)).valid).toBe(false);
  });

  it('treats unknown user / malformed hash as invalid (timing-equalized path)', async () => {
    expect((await testHasher.Verify('anything', null)).valid).toBe(false);
    expect((await testHasher.Verify('anything', 'plain-text-password')).valid).toBe(false);
    expect((await testHasher.Verify('anything', 'pbkdf2-sha256$x$y$z')).valid).toBe(false);
  });

  it('flags hashes with fewer iterations than the current setting for rehash', async () => {
    const oldHasher = new PasswordHasher({ iterations: 1000, minIterations: 1, allowLowIterations: true });
    const stored = await oldHasher.Hash('Upgrade-Me-1234');
    const newer = new PasswordHasher({ iterations: 2000, minIterations: 1, allowLowIterations: true });
    const result = await newer.Verify('Upgrade-Me-1234', stored);
    expect(result).toEqual({ valid: true, needsRehash: true });
  });

  it('refuses to be constructed with low iterations outside the test environment', () => {
    expect(
      () => new PasswordHasher({ iterations: 1000, minIterations: 600_000, allowLowIterations: false }),
    ).toThrow(/>= 600000/);
  });
});
