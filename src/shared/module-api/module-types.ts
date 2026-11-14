import type { RequestHandler, Response, Router } from 'express';
import type { AppConfig } from '../config';
import type {
  AuditPort,
  ClockPort,
  IdPort,
  PrescriptionDispenseCallbackPort,
  PrescriptionReaderPort,
  ReportQueryRegistry,
  SessionResolverPort,
  SettingsReaderPort,
} from '../contracts';
import type { DerivedKeys, FieldCipher, BlindIndex, PasswordHasher } from '../crypto';
import type { Db } from '../db';
import type { ClinicEventMap, EventBus, ClinicEventName, EventHandler } from '../events';
import type { AuthorizeHandler, ValidationSchemas, ResponseMeta } from '../http';
import type { Logger } from '../logger';

export type ModuleCode = 'AUT' | 'AUD' | 'SET' | 'PAT' | 'APT' | 'VIS' | 'INV' | 'RX' | 'BIL' | 'RPT';

export type ModuleHealth = 'ok' | 'degraded' | 'disabled';

/** Parsed `module.manifest.json` of a module. */
export interface ModuleManifest {
  code: ModuleCode;
  name: string;
  version: string;
  layer: number;
  /** Optional modules can be disabled by the Admin; AUT and AUD are core and cannot. */
  core: boolean;
  /** Module codes (public interfaces / ports) this module uses. Documentation + dependency matrix. */
  dependencies: string[];
  /** API path prefixes (relative to /api/v1) owned by the module; used by the module gate. */
  apiPrefixes: string[];
  permissions: string[];
  eventsEmitted: string[];
  eventsConsumed: string[];
  /** UI metadata read EAGERLY by the shell for navigation; screens load lazily from ui/module-ui.tsx. */
  ui: {
    basePath: string;
    /** Additional top-level paths the module's UI owns (e.g. RPT owns /dashboard). */
    extraBasePaths?: string[];
    navItems: Array<{ label: string; path: string; permission: string; order: number }>;
  };
}

/** The set of ports a module can call. Each is a forwarding proxy resolved at call time. */
export interface ClinicPorts {
  audit: AuditPort;
  settings: SettingsReaderPort;
  session: SessionResolverPort;
  prescriptionReader: PrescriptionReaderPort;
  prescriptionDispenseCallback: PrescriptionDispenseCallbackPort;
}

/** Implementations a module may provide to the rest of the system. */
export type ProvidedPorts = Partial<ClinicPorts>;

export interface ModuleHttpKit {
  /** New Express router. Declare `Authorize(...)` on EVERY route (deny by default). */
  CreateRouter(): Router;
  Authorize(permission: string): AuthorizeHandler;
  /** For routes any signed-in user may call (e.g. GET /auth/me). */
  RequireSession(): AuthorizeHandler;
  Validate(schemas: ValidationSchemas): RequestHandler;
  SendOk<T>(res: Response, data: T, meta?: ResponseMeta, status?: number): void;
}

export interface ModuleCryptoKit {
  cipher: FieldCipher;
  blindIndex: BlindIndex;
  passwordHasher: PasswordHasher;
  /** Derived subkeys (audit chain HMAC, note MAC...). Never log or return these. */
  keys: DerivedKeys;
}

/** Everything the composition root hands to `CreateModule`. */
export interface ModuleContext {
  code: ModuleCode;
  config: AppConfig;
  db: Db;
  logger: Logger;
  events: EventBus;
  ports: ClinicPorts;
  clock: ClockPort;
  ids: IdPort;
  http: ModuleHttpKit;
  crypto: ModuleCryptoKit;
  reports: ReportQueryRegistry;
  /** Runs `work` in one SQLite transaction (nested = savepoint). */
  WithTransaction<T>(work: (db: Db) => T): T;
  /** Publishes a domain event; call it AFTER the transaction has committed. */
  Publish<K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]): void;
}

export interface ModuleSubscription<K extends ClinicEventName = ClinicEventName> {
  event: K;
  handler: EventHandler<K>;
}

/** What `CreateModule(ctx)` returns. */
export interface ClinicModule {
  code: ModuleCode;
  manifest: ModuleManifest;
  /** Mounted under /api/v1. May be omitted for modules without HTTP routes. */
  router?: Router;
  /** Port implementations this module provides (e.g. AUD -> audit, AUT -> session, SET -> settings, RX -> prescriptionReader). */
  provides?: ProvidedPorts;
  subscriptions?: ModuleSubscription[];
  /** Called on graceful shutdown. */
  Shutdown?(): void | Promise<void>;
}

export type ModuleFactory = (ctx: ModuleContext) => ClinicModule;

export interface ModuleStatus {
  code: ModuleCode;
  state: ModuleHealth;
  core: boolean;
  error?: string;
  errorCount: number;
  lastErrorAt?: string;
}
