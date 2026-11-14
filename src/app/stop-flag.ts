import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Graceful shutdown trigger for stop-clinic.bat: the script creates data\stop.flag; the launcher polls for it,
 * deletes it and shuts down cleanly (drain, WAL checkpoint, release lock). Returns a function that stops watching.
 */
export function WatchStopFlag(dataDir: string, OnStop: () => void, intervalMs = 1000): () => void {
  const flagPath = join(dataDir, 'stop.flag');
  const timer = setInterval(() => {
    if (existsSync(flagPath)) {
      try {
        unlinkSync(flagPath);
      } catch {
        // ignore
      }
      OnStop();
    }
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
