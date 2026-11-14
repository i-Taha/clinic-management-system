import type { ModuleState } from '../../../shared/contracts';
import { AppError } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { SettingsRepository } from '../repository/settings-repository';
import { CORE_MODULE_CODES, FindCatalogEntry, MODULE_CATALOG } from '../types/module-catalog';
import type { ActorContext } from '../types/settings-types';
import { BuildAuditEvent } from './audit-events';

export interface ModuleStateItem {
  code: string;
  name: string;
  description: string;
  core: boolean;
  enabled: boolean;
}

const keyFor = (code: string): string => `modules.${code}.enabled`;

/**
 * Admin enable/disable switch for optional modules (US-SET-002, BR-SET-05). The switch is stored in the
 * `settings` table as `modules.<code>.enabled`; the kernel module gate reads it through
 * `SettingsReaderPort.GetModuleState`. Disabling hides a module but never touches its data.
 */
export class ModuleStateService {
  private cache = new Map<string, boolean>();
  private loaded = false;

  constructor(
    private readonly ctx: ModuleContext,
    private readonly repository: SettingsRepository,
  ) {}

  Refresh(): void {
    this.loaded = false;
  }

  private Load(): void {
    if (this.loaded) return;
    const next = new Map<string, boolean>();
    for (const row of this.repository.FindAll()) {
      if (row.key.startsWith('modules.') && row.key.endsWith('.enabled')) {
        next.set(row.key.slice('modules.'.length, -'.enabled'.length), row.value !== 'false');
      }
    }
    this.cache = next;
    this.loaded = true;
  }

  /** Hot path: called by the module gate on every request. Core modules are always enabled. */
  GetState(code: string): ModuleState {
    if (CORE_MODULE_CODES.has(code)) return 'enabled';
    this.Load();
    return this.cache.get(code) === false ? 'disabled' : 'enabled';
  }

  List(): ModuleStateItem[] {
    return MODULE_CATALOG.map((entry) => ({
      code: entry.code,
      name: entry.name,
      description: entry.description,
      core: entry.core,
      enabled: this.GetState(entry.code) === 'enabled',
    }));
  }

  SetEnabled(code: string, enabled: boolean, actor: ActorContext): ModuleStateItem {
    const entry = FindCatalogEntry(code);
    if (!entry) throw AppError.NotFound('Unknown module');
    if (entry.core) {
      this.ctx.ports.audit.Record(
        BuildAuditEvent(
          actor,
          'module.state.change',
          'module',
          code,
          `attempt to disable core module ${code}`,
          'denied',
        ),
      );
      throw AppError.BusinessRule('BR-SET-05', 'This module cannot be disabled.');
    }
    const changed = (this.GetState(code) === 'enabled') !== enabled;
    if (changed) {
      this.ctx.WithTransaction((db) => {
        this.repository.Upsert(db, {
          key: keyFor(code),
          value: String(enabled),
          valueType: 'boolean',
          description: `Admin switch for module ${code}`,
          userId: actor.userId,
          now: this.ctx.clock.NowIso(),
        });
        this.ctx.ports.audit.Record(
          BuildAuditEvent(
            actor,
            'module.state.change',
            'module',
            code,
            `module ${code}: ${enabled ? 'disabled -> enabled' : 'enabled -> disabled'}`,
          ),
          db,
        );
      });
      this.Refresh();
      this.ctx.Publish('ModuleStateChanged', { code, state: enabled ? 'ok' : 'disabled' });
    }
    return { code, name: entry.name, description: entry.description, core: false, enabled };
  }
}
