import type { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { Router as CreateExpressRouter } from 'express';
import type { Logger } from '../shared/logger';
import { GetLogger } from '../shared/logger';
import type { EventBus } from '../shared/events';
import { AppError, ErrorCode, FindUnauthorizedRoutes, IsClientCausedError } from '../shared/http';
import { CircuitBreaker, type CircuitBreakerOptions } from './circuit-breaker';
import type {
  ClinicModule,
  ModuleCode,
  ModuleContext,
  ModuleFactory,
  ModuleManifest,
  ModuleStatus,
} from '../shared/module-api';
import type { PortRegistry } from './port-registry';

export interface ModuleRegistration {
  code: ModuleCode;
  manifest: ModuleManifest;
  factory: ModuleFactory;
}

interface ModuleRecord {
  registration: ModuleRegistration;
  module: ClinicModule | null;
  status: ModuleStatus;
  breaker: CircuitBreaker;
  adminDisabled: boolean;
  /** Set when the module's own migration failed (it must not serve until fixed). */
  migrationFailed: boolean;
}

export interface ModuleLoaderOptions {
  breaker?: CircuitBreakerOptions;
  /** Reads the Admin enable/disable switch (SET). Core modules ignore it. */
  IsAdminDisabled?: (code: ModuleCode) => boolean;
  Now?: () => number;
}

/**
 * Registers modules inside a try/catch boundary (ADR-004, architecture 6). A module that throws while loading
 * is marked `degraded` and replaced by a 503 stub; every other module keeps working. Errors thrown by a module's
 * request handlers are counted by a circuit breaker which degrades the module temporarily.
 */
export class ModuleLoader {
  private readonly records = new Map<ModuleCode, ModuleRecord>();
  private readonly logger: Logger = GetLogger('module-loader');
  private readonly Now: () => number;

  constructor(
    private readonly events: EventBus,
    private readonly portRegistry: PortRegistry,
    private readonly options: ModuleLoaderOptions = {},
  ) {
    this.Now = options.Now ?? Date.now;
  }

  /** Loads one module; never throws. */
  Register(registration: ModuleRegistration, ctx: ModuleContext): ModuleStatus {
    const { code, manifest, factory } = registration;
    const status: ModuleStatus = { code, state: 'ok', core: manifest.core, errorCount: 0 };
    const record: ModuleRecord = {
      registration,
      module: null,
      status,
      breaker: new CircuitBreaker(this.options.breaker),
      adminDisabled: false,
      migrationFailed: false,
    };
    this.records.set(code, record);
    try {
      const module = factory(ctx);
      record.module = module;
      if (module.provides) this.portRegistry.Provide(module.provides);
      for (const subscription of module.subscriptions ?? []) {
        this.events.Subscribe(subscription.event, code, subscription.handler as never);
      }
      this.logger.Info('module loaded', { module: code });
    } catch (error) {
      status.state = 'degraded';
      status.error = error instanceof Error ? error.message : 'load failed';
      status.errorCount += 1;
      status.lastErrorAt = new Date(this.Now()).toISOString();
      this.logger.Error('module failed to load; other modules continue', {
        module: code,
        error: status.error,
      });
    }
    return status;
  }

  /** Marks a module degraded from outside (e.g. its migration failed). */
  MarkDegraded(code: ModuleCode, reason: string): void {
    const record = this.records.get(code);
    if (!record) return;
    record.migrationFailed = true;
    record.status.state = 'degraded';
    record.status.error = reason;
    record.status.lastErrorAt = new Date(this.Now()).toISOString();
  }

  RecordRuntimeError(code: ModuleCode, error: unknown): void {
    const record = this.records.get(code);
    if (!record) return;
    record.status.errorCount += 1;
    record.status.lastErrorAt = new Date(this.Now()).toISOString();
    record.status.error = error instanceof Error ? error.message : 'runtime error';
    if (record.breaker.RecordError(this.Now())) {
      this.logger.Error('module circuit opened', { module: code });
    }
  }

  /** Effective state: Admin switch, load/migration failure and circuit-breaker cooldown are all taken into account. */
  GetState(code: ModuleCode): ModuleStatus['state'] {
    const record = this.records.get(code);
    if (!record) return 'disabled';
    const adminDisabled = record.adminDisabled || (this.options.IsAdminDisabled?.(code) ?? false);
    if (!record.status.core && adminDisabled) return 'disabled';
    if (record.module === null || record.migrationFailed) return 'degraded';
    if (record.breaker.IsOpen(this.Now())) return 'degraded';
    return 'ok';
  }

  SetAdminDisabled(code: ModuleCode, disabled: boolean): void {
    const record = this.records.get(code);
    if (record && !record.status.core) record.adminDisabled = disabled;
  }

  GetStatuses(): ModuleStatus[] {
    return [...this.records.values()].map((record) => ({
      ...record.status,
      state: this.GetState(record.status.code),
    }));
  }

  /**
   * Startup self-check (security-design 4, T-23, F-05): lists routes of loaded modules that declare neither
   * Authorize nor RequireSession. `publicRoutes` entries look like 'POST /auth/login'.
   */
  FindUnprotectedRoutes(
    publicRoutes: readonly string[],
  ): Array<{ code: ModuleCode; core: boolean; routes: string[] }> {
    const findings: Array<{ code: ModuleCode; core: boolean; routes: string[] }> = [];
    for (const record of this.records.values()) {
      if (!record.module?.router) continue;
      const routes = FindUnauthorizedRoutes(record.module.router, publicRoutes);
      if (routes.length > 0) findings.push({ code: record.registration.code, core: record.status.core, routes });
    }
    return findings;
  }

  /** One router that mounts every loaded module behind a prefix gate and an error-attribution hook. */
  CreateRouter(): Router {
    const outer = CreateExpressRouter();
    for (const record of this.records.values()) {
      const { code, manifest } = record.registration;
      outer.use(this.CreateGate(code, manifest.apiPrefixes));
      if (record.module?.router) {
        outer.use(record.module.router);
        outer.use(this.CreateErrorAttribution(code, manifest.apiPrefixes));
      }
    }
    return outer;
  }

  async ShutdownAll(): Promise<void> {
    for (const record of this.records.values()) {
      try {
        await record.module?.Shutdown?.();
      } catch (error) {
        this.logger.Warn('module shutdown failed', { module: record.status.code, error: String(error) });
      }
    }
  }

  /**
   * Prefix patterns: '/patients' matches itself and everything below; '/doctors$' matches exactly '/doctors';
   * a star character matches exactly one path segment (for example doctors, any id, schedule).
   */
  private MatchesPrefix(path: string, prefixes: readonly string[]): boolean {
    return prefixes.some((prefix) => {
      if (prefix.endsWith('$')) return path === prefix.slice(0, -1);
      if (prefix.includes('*')) {
        const escaped = prefix.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]+');
        return new RegExp(`^${escaped}(/|$)`).test(path);
      }
      return path === prefix || path.startsWith(`${prefix}/`);
    });
  }

  /** Blocks requests that belong to a disabled/degraded module with 503 (module gate). */
  private CreateGate(code: ModuleCode, prefixes: readonly string[]): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction) => {
      if (!this.MatchesPrefix(req.path, prefixes)) return next();
      const state = this.GetState(code);
      if (state === 'disabled') {
        return next(
          new AppError(503, ErrorCode.MODULE_DISABLED, `Module ${code} is disabled`, undefined, {
            module: code,
          }),
        );
      }
      if (state === 'degraded') {
        return next(
          new AppError(
            503,
            ErrorCode.MODULE_DEGRADED,
            `Module ${code} is temporarily unavailable`,
            undefined,
            { module: code },
          ),
        );
      }
      return next();
    };
  }

  private CreateErrorAttribution(code: ModuleCode, prefixes: readonly string[]) {
    return (error: unknown, req: Request, res: Response, next: NextFunction): void => {
      if (res.locals.faultModule === undefined && this.MatchesPrefix(req.path, prefixes)) {
        res.locals.faultModule = code;
        // Client errors (4xx AppError) are normal behaviour, not module faults.
        if (!IsClientCausedError(error)) this.RecordRuntimeError(code, error);
      }
      next(error);
    };
  }
}
