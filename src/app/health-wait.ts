import { request } from 'node:http';

/** Resolves true as soon as GET <baseUrl>/api/health answers 200; false after the timeout. */
export async function WaitForHealth(port: number, timeoutMs = 20_000, intervalMs = 150): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await ProbeHealth(port)) return true;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, intervalMs));
  }
  return false;
}

export function ProbeHealth(port: number): Promise<boolean> {
  return new Promise((resolvePromise) => {
    const req = request(
      { host: '127.0.0.1', port, path: '/api/health', method: 'GET', timeout: 1500 },
      (res) => {
        res.resume();
        resolvePromise(res.statusCode === 200);
      },
    );
    req.on('error', () => resolvePromise(false));
    req.on('timeout', () => {
      req.destroy();
      resolvePromise(false);
    });
    req.end();
  });
}
