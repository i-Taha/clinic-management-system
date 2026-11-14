import type { SettingValue, SettingsReaderPort, ModuleState } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import { AppError } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { SettingsRepository } from '../repository/settings-repository';
import type { ActorContext, SettingChange, SettingItem, TypedSettingValue } from '../types/settings-types';
import {
  FindSettingDefinition,
  SETTING_DEFINITIONS,
  type SettingDefinition,
} from '../validation/settings-definitions';
import { BuildAuditEvent } from './audit-events';
import { DecodeSettingValue, EncodeSettingValue, FormatForAudit, ToPortValue } from './settings-codec';

type ModuleStateLookup = (code: string) => ModuleState;

/** Typed get/set with validation and audit (US-SET-001). Also implements the read side of `SettingsReaderPort`. */
export class SettingsService implements SettingsReaderPort {
  private cache: Map<string, TypedSettingValue> | null = null;
  private updatedAt = new Map<string, string>();

  constructor(
    private readonly ctx: ModuleContext,
    private readonly repository: SettingsRepository,
    private readonly lookupModuleState: ModuleStateLookup,
  ) {}

  /** Drops the in-memory cache (after writes and after a restore replaced the database content). */
  Refresh(): void {
    this.cache = null;
  }

  private Values(): Map<string, TypedSettingValue> {
    if (this.cache) return this.cache;
    const values = new Map<string, TypedSettingValue>(
      SETTING_DEFINITIONS.map((definition) => [definition.key, definition.defaultValue]),
    );
    const updated = new Map<string, string>();
    for (const row of this.repository.FindAll()) {
      const definition = FindSettingDefinition(row.key);
      if (!definition) continue;
      values.set(row.key, DecodeSettingValue(definition, row));
      updated.set(row.key, row.updatedAt);
    }
    this.updatedAt = updated;
    this.cache = values;
    return values;
  }

  GetTyped(key: string): TypedSettingValue {
    return this.Values().get(key) ?? null;
  }

  GetSetting(key: string): SettingValue {
    return ToPortValue(this.GetTyped(key));
  }

  GetSettingOr<T extends string | number | boolean>(key: string, fallback: T): T {
    const value = this.GetSetting(key);
    return value !== null && typeof value === typeof fallback ? (value as T) : fallback;
  }

  GetModuleState(code: string): ModuleState {
    return this.lookupModuleState(code);
  }

  List(): SettingItem[] {
    const values = this.Values();
    return SETTING_DEFINITIONS.map((definition) => ({
      key: definition.key,
      group: definition.group,
      valueType: definition.valueType,
      value: values.get(definition.key) ?? null,
      defaultValue: definition.defaultValue,
      description: definition.description,
      note: definition.note ?? null,
      updatedAt: this.updatedAt.get(definition.key) ?? null,
      isDefault: !this.updatedAt.has(definition.key),
    }));
  }

  /** Validates every entry, then writes all changes and the audit row in ONE transaction (all or nothing). */
  Update(input: Record<string, unknown>, actor: ActorContext): SettingItem[] {
    const accepted = this.ValidateAll(input);
    const changes = this.ComputeChanges(accepted);
    if (changes.length > 0) {
      const now = this.ctx.clock.NowIso();
      this.ctx.WithTransaction((db) => {
        for (const change of changes) this.WriteChange(db, change, actor, now);
        this.ctx.ports.audit.Record(
          BuildAuditEvent(actor, 'settings.update', 'settings', null, this.Summarize(changes)),
          db,
        );
      });
      this.Refresh();
    }
    return this.List();
  }

  private WriteChange(db: Db, change: SettingChange, actor: ActorContext, now: string): void {
    const definition = FindSettingDefinition(change.key) as SettingDefinition;
    this.repository.Upsert(db, {
      key: change.key,
      value: EncodeSettingValue(definition, change.newValue),
      valueType: definition.valueType,
      description: definition.description,
      userId: actor.userId,
      now,
    });
  }

  private ValidateAll(input: Record<string, unknown>): Map<string, TypedSettingValue> {
    const accepted = new Map<string, TypedSettingValue>();
    const fieldErrors: Record<string, string[]> = {};
    for (const [key, raw] of Object.entries(input)) {
      const definition = FindSettingDefinition(key);
      if (!definition) {
        fieldErrors[key] = ['unknown setting'];
        continue;
      }
      const parsed = definition.schema.safeParse(raw);
      if (parsed.success) accepted.set(key, parsed.data as TypedSettingValue);
      else fieldErrors[key] = parsed.error.issues.map((issue) => issue.message);
    }
    if (Object.keys(fieldErrors).length > 0)
      throw AppError.Validation('Some settings are invalid', fieldErrors);
    return accepted;
  }

  private ComputeChanges(accepted: Map<string, TypedSettingValue>): SettingChange[] {
    const current = this.Values();
    const changes: SettingChange[] = [];
    for (const [key, newValue] of accepted) {
      const oldValue = current.get(key) ?? null;
      if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) changes.push({ key, oldValue, newValue });
    }
    return changes;
  }

  private Summarize(changes: SettingChange[]): string {
    return changes
      .map(
        (change) => `${change.key}: ${FormatForAudit(change.oldValue)} -> ${FormatForAudit(change.newValue)}`,
      )
      .join('; ');
  }
}
