import { createServer } from 'node:net';

/** True when nothing is listening on host:port (we try to bind it ourselves). */
export function IsPortFree(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolvePromise) => {
    const probe = createServer();
    probe.once('error', () => resolvePromise(false));
    probe.once('listening', () => probe.close(() => resolvePromise(true)));
    probe.listen(port, host);
  });
}

/**
 * Picks the first free port starting at `startPort` (architecture 3.3 step 3).
 * `IsFree` is injectable for tests.
 */
export async function PickPort(
  startPort: number,
  maxAttempts = 50,
  IsFree: (port: number) => Promise<boolean> = IsPortFree,
): Promise<number> {
  for (let offset = 0; offset < maxAttempts; offset += 1) {
    const candidate = startPort + offset;
    if (candidate > 65535) break;
    if (await IsFree(candidate)) return candidate;
  }
  throw new Error(`No free port found in range ${startPort}-${startPort + maxAttempts - 1}`);
}
