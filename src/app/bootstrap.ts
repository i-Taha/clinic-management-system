import { Router, type Express } from 'express';
import type { AppConfig } from '../shared/config';
import { systemClock, uuidGenerator, type ClockPort, type IdPort } from '../shared/contracts';
import { BlindIndex, FieldCipher, LoadKeys, PasswordHasher, type DerivedKeys } from '../shared/crypto';
import { MIN_PRODUCTION_PBKDF2_ITERATIONS } from '../shared/config';
import {
  OpenDatabase,
  QuickCheck,
  RunMigrations,
  TableHasRows,
  WithTransaction,
  type Db,
  type MigrationReport,
} from '../shared/db';
import { EventBus } from '../shared/events';
import { CreateAccessControl, SendOk, Validate } from '../shared/http';
import { GetLogger } from '../shared/logger';
import type { ModuleCode, ModuleContext } from '../shared/module-api';
import { GetModuleRegistrations } from './compose';
import { ModuleLoader, type ModuleRegistration } from './module-loader';
import { PortRegistry } from './port-registry';
import { CreateServer, PUBLIC_API_PATHS } from './server';
import type { ReportQueryPort, ReportQueryRegistry } from '../shared/contracts';

export class FatalStartupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FatalStartupError';
  }
}

export interface BuildOptions {
  config: AppConfig;
  /** Provide an existing database (tests use ':memory:'). */
  db?: Db;
  keys?: DerivedKeys;
  registrations?: ModuleRegistration[];
  clock?: ClockPort;
  ids?: IdPort;
  /** Port the HTTP server will listen on (defaults to config.port). */
  port?: number;
  skipMigrations?: boolean;
}

export interface Application {
  app: Express;
  config: AppConfig;
  db: Db;
  loader: ModuleLoader;
  events: EventBus;
  portRegistry: PortRegistry;
  migrationReport: MigrationReport | null;
  SetPort(port: number): void;
  Close(): Promise<void>;
}

const logger = GetLogger('bootstrap');

class ReportRegistry implements ReportQueryRegistry {
  private readonly ports: ReportQueryPort[] = [];
  Register(port: ReportQueryPort): void {
    this.ports.push(port);
  }
  List(): readonly ReportQueryPort[] {
    return this.ports;
  }
  Find(name: string): ReportQueryPort | undefined {
    return this.ports.find((port) => port.name === name);
  }
}

/** Module codes that own a migration folder of the same name. */
const MIGRATED_MODULES: ReadonlySet<string> = new Set([
  'AUD',
  'AUT',
  'SET',
  'PAT',
  'APT',
  'VIS',
  'INV',
  'RX',
  'BIL',
]);

/**
 * F-05: fail closed when a module route declares no permission. A core module with such a route aborts startup;
 * an optional module is degraded (503) so its undeclared routes are never served. Logged loudly, route labels only.
 */
function EnforceRouteAuthorization(loader: ModuleLoader): void {
  const publicRoutes = PUBLIC_API_PATHS.map((path) => `POST ${path}`);
  for (const finding of loader.FindUnprotectedRoutes(publicRoutes)) {
    logger.Error('SECURITY: routes without a declared permission (Authorize/RequireSession)', {
      module: finding.code,
      routes: finding.routes.join('; '),
    });
    if (finding.core) {
      throw new FatalStartupError(
        `Core module ${finding.code} has routes without a declared permission: ${finding.routes.join(', ')}`,
      );
    }
    loader.MarkDegraded(finding.code, 'routes without declared permission (blocked at startup)');
  }
}

/**
 * Builds the complete application WITHOUT listening: config -> DB -> migrations -> keys -> ports -> modules -> HTTP.
 * Used by the launcher and by tests (supertest against `app`).
 */
export function BuildApplication(options: BuildOptions): Application {
  const { config } = options;
  const db = options.db ?? OpenDatabase(config.dbPath);
  if (config.dbPath !== ':memory:' && !options.db && !QuickCheck(db)) {
    throw new FatalStartupError(
      'Database integrity check failed. Restore from a backup (docs/backup-restore-guide.md).',
    );
  }

  let migrationReport: MigrationReport | null = null;
  if (!options.skipMigrations) {
    migrationReport = RunMigrations(db, config.migrationsDir);
    if (!migrationReport.coreOk) {
      throw new FatalStartupError(
        `Core migrations failed (${migrationReport.failedModules.join(', ')}); refusing to start.`,
      );
    }
  }

  const hasEncryptedData = TableHasRows(db, 'patients') || TableHasRows(db, 'audit_log');
  const keys = options.keys ?? LoadKeys(config.keysDir, { createIfMissing: !hasEncryptedData });
  const crypto = {
    cipher: new FieldCipher(keys.phiKey, keys.keyId),
    blindIndex: new BlindIndex(keys.blindIndexKey),
    passwordHasher: new PasswordHasher({
      iterations: config.pbkdf2Iterations,
      minIterations: MIN_PRODUCTION_PBKDF2_ITERATIONS,
      allowLowIterations: config.nodeEnv === 'test',
    }),
    keys,
  };

  let listeningPort = options.port ?? config.port;
  const events = new EventBus();
  const portRegistry = new PortRegistry();
  const clock = options.clock ?? systemClock;
  const ids = options.ids ?? uuidGenerator;
  const reports = new ReportRegistry();
  const loader = new ModuleLoader(events, portRegistry, {
    IsAdminDisabled: (code) => portRegistry.ports.settings.GetModuleState(code) === 'disabled',
  });
  const { Authorize, RequireSession } = CreateAccessControl(() => portRegistry.ports.audit);

  const BuildContext = (code: ModuleCode): ModuleContext => ({
    code,
    config,
    db,
    logger: GetLogger(code),
    events,
    ports: portRegistry.ports,
    clock,
    ids,
    http: { CreateRouter: () => Router(), Authorize, RequireSession, Validate, SendOk },
    crypto,
    reports,
    WithTransaction: <T>(work: (handle: Db) => T): T => WithTransaction(db, work),
    Publish: (name, payload) => {
      events.Publish(name, payload);
    },
  });

  for (const registration of options.registrations ?? GetModuleRegistrations()) {
    loader.Register(registration, BuildContext(registration.code));
    if (
      migrationReport?.failedModules.includes(registration.code as never) &&
      MIGRATED_MODULES.has(registration.code)
    ) {
      loader.MarkDegraded(registration.code, 'database migration failed');
    }
  }

  EnforceRouteAuthorization(loader);

  const app = CreateServer({ config, loader, portRegistry, GetPort: () => listeningPort });
  logger.Info('application assembled', {
    modules: loader
      .GetStatuses()
      .map((s) => `${s.code}:${s.state}`)
      .join(','),
  });

  return {
    app,
    config,
    db,
    loader,
    events,
    portRegistry,
    migrationReport,
    SetPort: (port) => {
      listeningPort = port;
    },
    Close: async () => {
      await loader.ShutdownAll();
      if (db.open) db.close();
    },
  };
}
