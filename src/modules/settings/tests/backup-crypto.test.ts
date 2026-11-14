import { describe, expect, it } from 'vitest';
import {
  BACKUP_MAGIC,
  BackupCryptoError,
  ChooseIterations,
  DeriveBackupKey,
  MIN_PRODUCTION_BACKUP_ITERATIONS,
  OpenBackupFile,
  ParseHeader,
  SealBackup,
} from '../service/backup-crypto';
import { BuildContainer, ParseContainer, SameSchemaVersions, Sha256Hex } from '../service/backup-container';
import type { BackupManifest } from '../types/backup-types';

const PASS = 'a long enough passphrase';

async function Seal(plain: Buffer, iterations = 1000): Promise<Buffer> {
  return SealBackup(await DeriveBackupKey(PASS, iterations), plain);
}

describe('backup encryption (ADR-009)', () => {
  it('round-trips and starts with the CMSBK1 header, salt, iv and iteration count', async () => {
    const plain = Buffer.from('hello backup '.repeat(100));
    const file = await Seal(plain, 2000);
    expect(file.subarray(0, 6).toString('ascii')).toBe('CMSBK1');
    expect(ParseHeader(file).iterations).toBe(2000);
    expect(await OpenBackupFile(file, PASS, true)).toEqual(plain);
  });

  it('uses a fresh salt and IV per file (same input, different ciphertext)', async () => {
    const plain = Buffer.from('same');
    const a = await Seal(plain);
    const b = await Seal(plain);
    expect(a.equals(b)).toBe(false);
    expect(ParseHeader(a).salt.equals(ParseHeader(b).salt)).toBe(false);
  });

  it('rejects a wrong passphrase without revealing anything else', async () => {
    const file = await Seal(Buffer.from('secret'));
    await expect(OpenBackupFile(file, 'another passphrase!', true)).rejects.toMatchObject({
      reason: 'WRONG_PASSPHRASE_OR_DAMAGED',
    });
  });

  it('detects tampering in the header (salt, iv, iterations), the body and the tag', async () => {
    const file = await Seal(Buffer.from('secret '.repeat(50)));
    for (const offset of [7, 25, 37, 45, file.length - 1]) {
      const copy = Buffer.from(file);
      copy[offset] = (copy[offset] ?? 0) ^ 1;
      await expect(OpenBackupFile(copy, PASS, true)).rejects.toBeInstanceOf(BackupCryptoError);
    }
  });

  it('rejects truncated and foreign files as bad format', async () => {
    await expect(OpenBackupFile(Buffer.from('nope'), PASS, true)).rejects.toMatchObject({
      reason: 'BAD_FORMAT',
    });
    const file = await Seal(Buffer.from('x'));
    expect(() => ParseHeader(Buffer.concat([Buffer.from('XXXXXX'), file.subarray(6)]))).toThrow(
      BackupCryptoError,
    );
    expect(BACKUP_MAGIC.toString()).toBe('CMSBK1');
  });

  it('enforces the 600000-iteration floor outside the test environment (downgrade protection)', async () => {
    const weak = await Seal(Buffer.from('x'), 1000);
    await expect(OpenBackupFile(weak, PASS, false)).rejects.toMatchObject({ reason: 'BAD_ITERATIONS' });
    expect(ChooseIterations({ allowLowIterations: false, configured: 1000 })).toBe(
      MIN_PRODUCTION_BACKUP_ITERATIONS,
    );
    expect(ChooseIterations({ allowLowIterations: false, configured: 900_000 })).toBe(900_000);
    expect(ChooseIterations({ allowLowIterations: true, configured: 1000 })).toBe(1000);
    expect(ChooseIterations({ allowLowIterations: true, configured: 10 })).toBe(1000);
    expect(ChooseIterations({ allowLowIterations: false, configured: 99_000_000 })).toBe(10_000_000);
  });

  it('accepts the production floor of 600000 iterations', async () => {
    const strong = await Seal(Buffer.from('prod'), 600_000);
    expect(await OpenBackupFile(strong, PASS, false)).toEqual(Buffer.from('prod'));
  });
});

describe('backup container', () => {
  const manifest: BackupManifest = {
    format: 'CMSBK1',
    createdAt: '2026-11-14T10:00:00.000Z',
    appVersion: '1.0.0',
    schemaVersions: { CORE: 1, SET: 1 },
    dbSha256: Sha256Hex(Buffer.from('db')),
    dbBytes: 2,
    auditHeadHash: null,
    keyIncluded: true,
  };

  it('round-trips manifest, key bytes and database bytes', () => {
    const container = BuildContainer(manifest, Buffer.from('key'), Buffer.from('db'));
    const opened = ParseContainer(container);
    expect(opened.manifest).toEqual(manifest);
    expect(opened.keyBytes?.toString()).toBe('key');
    expect(opened.dbBytes.toString()).toBe('db');
  });

  it('handles a missing key and rejects malformed content', () => {
    const opened = ParseContainer(
      BuildContainer({ ...manifest, keyIncluded: false }, null, Buffer.from('db')),
    );
    expect(opened.keyBytes).toBeNull();
    expect(() => ParseContainer(Buffer.from('garbage'))).toThrow(/malformed/);
    const broken = BuildContainer({ ...manifest, dbSha256: 'zz' }, null, Buffer.from('db'));
    expect(() => ParseContainer(broken)).toThrow(/malformed/);
  });

  it('compares schema versions exactly', () => {
    expect(SameSchemaVersions({ A: 1, B: 2 }, { B: 2, A: 1 })).toBe(true);
    expect(SameSchemaVersions({ A: 1 }, { A: 2 })).toBe(false);
    expect(SameSchemaVersions({ A: 1 }, { A: 1, B: 1 })).toBe(false);
  });
});
