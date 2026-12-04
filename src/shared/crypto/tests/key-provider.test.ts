import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { KeyMissingError, LoadKeys } from '..';

const created: string[] = [];
function TempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'cms-keys-'));
  created.push(dir);
  return dir;
}
afterEach(() => {
  while (created.length) rmSync(created.pop() as string, { recursive: true, force: true });
});

describe('LoadKeys', () => {
  it('creates a 256-bit master key on first run and reuses it afterwards', () => {
    const dir = join(TempDir(), 'keys');
    const first = LoadKeys(dir, { createIfMissing: true, skipPermissionHardening: true });
    expect(Buffer.from(readFileSync(join(dir, 'master.key'), 'utf8'), 'base64')).toHaveLength(32);
    const second = LoadKeys(dir, { createIfMissing: false });
    expect(second.phiKey.equals(first.phiKey)).toBe(true);
  });

  it('fails closed when the key is missing and creation is not allowed (encrypted data exists) (TC-SET-015)', () => {
    expect(() => LoadKeys(join(TempDir(), 'nokeys'), { createIfMissing: false })).toThrow(KeyMissingError);
  });
});
