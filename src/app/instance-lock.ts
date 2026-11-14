import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface LockInfo {
  pid: number;
  startedAt: string;
}

export interface LockResult {
  acquired: boolean;
  /** Present when another live instance holds the lock. */
  existing?: LockInfo;
}

function IsProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Single-instance guard (architecture 3.3 step 2): lock file with pid; stale locks are taken over. */
export function AcquireInstanceLock(dataDir: string, pid: number = process.pid): LockResult {
  mkdirSync(dataDir, { recursive: true });
  const lockPath = join(dataDir, 'app.lock');
  if (existsSync(lockPath)) {
    try {
      const existing = JSON.parse(readFileSync(lockPath, 'utf8')) as LockInfo;
      if (existing.pid !== pid && IsProcessAlive(existing.pid)) return { acquired: false, existing };
    } catch {
      // corrupt lock file: treat as stale
    }
  }
  writeFileSync(lockPath, JSON.stringify({ pid, startedAt: new Date().toISOString() } satisfies LockInfo));
  return { acquired: true };
}

export function ReleaseInstanceLock(dataDir: string): void {
  try {
    unlinkSync(join(dataDir, 'app.lock'));
  } catch {
    // already gone
  }
}
