import type { Server } from 'node:http';
import { LoadConfig } from '../shared/config';
import { ConfigureLogging, GetLogger } from '../shared/logger';
import { ReadAppVersion, ResolveAppRoot } from './app-root';
import { BuildApplication } from './bootstrap';
import { OpenBrowser } from './browser-opener';
import { ProbeHealth, WaitForHealth } from './health-wait';
import { AcquireInstanceLock, ReleaseInstanceLock } from './instance-lock';
import { PickPort } from './port-picker';
import { ReadRuntimeInfo, RemoveRuntimeInfo, WriteRuntimeInfo } from './runtime-info';
import { WatchStopFlag } from './stop-flag';

const logger = GetLogger('launcher');

/** Single entry point: starts the whole clinic app in ONE process (architecture 3.3). */
async function Main(): Promise<void> {
  const startedAt = Date.now();
  const appRoot = ResolveAppRoot();
  const config = LoadConfig({ appRoot, appVersion: ReadAppVersion(appRoot) });
  ConfigureLogging({ level: config.logLevel, logsDir: config.logsDir, toConsole: true });
  const noOpen = process.argv.includes('--no-open') || !config.openBrowser;

  const lock = AcquireInstanceLock(config.dataDir);
  if (!lock.acquired) {
    const runtime = ReadRuntimeInfo(config.dataDir);
    if (runtime && (await ProbeHealth(runtime.port))) {
      console.log(`Clinic Management System is already running at ${runtime.url}`);
      if (!noOpen) OpenBrowser(runtime.url);
      return;
    }
    console.error(
      'Another instance holds the lock but is not responding. Run scripts\\stop-clinic.bat and retry.',
    );
    process.exitCode = 1;
    return;
  }

  const port = await PickPort(config.port);
  const application = BuildApplication({ config, port });
  const server: Server = application.app.listen(port, config.host);
  await new Promise<void>((resolvePromise, reject) => {
    server.once('listening', resolvePromise);
    server.once('error', reject);
  });
  application.SetPort(port);

  const url = `http://127.0.0.1:${port}`;
  WriteRuntimeInfo(config.dataDir, {
    pid: process.pid,
    port,
    url,
    startedAt: new Date().toISOString(),
    version: config.appVersion,
  });

  const healthy = await WaitForHealth(port);
  if (!healthy) logger.Warn('health check did not answer in time');
  console.log(
    `Clinic Management System ${config.appVersion} is running at ${url} (started in ${Date.now() - startedAt} ms)`,
  );
  console.log('Close this window or run scripts\\stop-clinic.bat to stop.');
  if (!noOpen && healthy) OpenBrowser(url);

  let shuttingDown = false;
  const Shutdown = async (reason: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.Info('shutting down', { reason });
    await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    await application.Close();
    RemoveRuntimeInfo(config.dataDir);
    ReleaseInstanceLock(config.dataDir);
    process.exit(0);
  };
  WatchStopFlag(config.dataDir, () => void Shutdown('stop flag'));
  process.on('SIGINT', () => void Shutdown('SIGINT'));
  process.on('SIGTERM', () => void Shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) =>
    logger.Error('unhandled rejection', { error: String(reason) }),
  );
  process.on('uncaughtException', (error) => {
    logger.Error('uncaught exception', { error: error.message });
    void Shutdown('uncaught exception');
  });
}

Main().catch((error: unknown) => {
  console.error(`Startup failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
