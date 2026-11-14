import { spawn } from 'node:child_process';

/** Opens the default browser at `url` (Windows/macOS/Linux). Failure is non-fatal: the URL is printed anyway. */
export function OpenBrowser(url: string): void {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '""', url], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // ignore: user can open the printed URL manually
  }
}
