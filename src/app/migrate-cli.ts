import { LoadConfig } from '../shared/config';
import { OpenDatabase, RunMigrations } from '../shared/db';
import { ConfigureLogging } from '../shared/logger';
import { ResolveAppRoot } from './app-root';

/** `npm run migrate`: applies all module migrations to the configured database and prints a report. */
function Main(): void {
  const appRoot = ResolveAppRoot();
  const config = LoadConfig({ appRoot });
  ConfigureLogging({ level: config.logLevel, toConsole: false });
  const db = OpenDatabase(config.dbPath);
  const report = RunMigrations(db, config.migrationsDir);
  for (const result of report.results) {
    const detail =
      result.status === 'ok'
        ? `applied ${result.applied.length}, skipped ${result.skipped}`
        : `FAILED: ${result.error}`;
    console.log(`${result.module.padEnd(5)} ${detail}`);
  }
  db.close();
  if (!report.coreOk || report.failedModules.length > 0) {
    console.error('Migration failed.');
    process.exit(1);
  }
  console.log(`Database ready: ${config.dbPath}`);
}

Main();
