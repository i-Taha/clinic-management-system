import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hkdfSync, randomBytes } from 'node:crypto';
import { join } from 'node:path';

export class KeyMissingError extends Error {
  constructor() {
    super('Encryption key file is missing but encrypted data exists; refusing to start (fail closed).');
    this.name = 'KeyMissingError';
  }
}

/** Independent subkeys derived from the master key via HKDF-SHA256 (security-design 7). */
export interface DerivedKeys {
  keyId: string;
  phiKey: Buffer;
  blindIndexKey: Buffer;
  auditChainKey: Buffer;
  noteMacKey: Buffer;
}

const MASTER_KEY_FILE = 'master.key';
const KEY_ID = 'k1';

function Derive(master: Buffer, label: string): Buffer {
  return Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), label, 32));
}

export function DeriveKeys(master: Buffer): DerivedKeys {
  return {
    keyId: KEY_ID,
    phiKey: Derive(master, 'phi-enc-v1'),
    blindIndexKey: Derive(master, 'blind-index-v1'),
    auditChainKey: Derive(master, 'audit-chain-v1'),
    noteMacKey: Derive(master, 'note-mac-v1'),
  };
}

/** Best-effort: restrict the key file to the current Windows user (icacls). Failure is non-fatal. */
function RestrictFileToCurrentUser(filePath: string): boolean {
  if (process.platform !== 'win32') return true;
  const user = process.env.USERNAME;
  if (!user) return false;
  try {
    execFileSync('icacls', [filePath, '/inheritance:r', '/grant:r', `${user}:(F)`], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export interface LoadKeysOptions {
  /** Create a new master key when none exists. Must be false when encrypted data already exists. */
  createIfMissing: boolean;
  /** Skip icacls hardening (tests). */
  skipPermissionHardening?: boolean;
}

/**
 * Loads (or creates on first run) the 256-bit master key under keysDir and derives the subkeys.
 * The key never lives in the repository (data/ is git-ignored). Fail closed when missing and not allowed to create.
 */
export function LoadKeys(keysDir: string, options: LoadKeysOptions): DerivedKeys {
  const keyPath = join(keysDir, MASTER_KEY_FILE);
  if (existsSync(keyPath)) {
    const master = Buffer.from(readFileSync(keyPath, 'utf8').trim(), 'base64');
    if (master.length !== 32) throw new Error('master key file is corrupt (expected 32 bytes)');
    return DeriveKeys(master);
  }
  if (!options.createIfMissing) throw new KeyMissingError();
  mkdirSync(keysDir, { recursive: true });
  const master = randomBytes(32);
  writeFileSync(keyPath, master.toString('base64'), { encoding: 'utf8', mode: 0o600 });
  if (!options.skipPermissionHardening) RestrictFileToCurrentUser(keyPath);
  return DeriveKeys(master);
}
