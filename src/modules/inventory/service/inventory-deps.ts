import type { AuditEventInput } from '../../../shared/contracts';
import type { ModuleContext } from '../../../shared/module-api';
import type { BatchRepository } from '../repository/batch-repository';
import type { DispensationRepository } from '../repository/dispensation-repository';
import type { ItemRepository } from '../repository/item-repository';
import type { StockMovementRepository } from '../repository/stock-movement-repository';
import type { Actor } from '../types/inventory-types';

/** Everything the services share: the module context and the repositories (all on the one SQLite connection). */
export interface InventoryDeps {
  ctx: ModuleContext;
  items: ItemRepository;
  batches: BatchRepository;
  movements: StockMovementRepository;
  dispensations: DispensationRepository;
}

export const DEFAULT_NEAR_EXPIRY_DAYS = 30;
export const NEAR_EXPIRY_SETTING_KEY = 'inventory.nearExpiryDays';
const MAX_NEAR_EXPIRY_DAYS = 365;
const MS_PER_DAY = 86_400_000;

/** Today as YYYY-MM-DD in UTC (same basis as the DB trigger's date('now')). */
export function Today(ctx: ModuleContext): string {
  return ctx.clock.NowIso().slice(0, 10);
}

/**
 * Near-expiry window in days, from SET when available. Invalid or missing values fall back to the default (30, A29)
 * so a bad setting can never disable the alert silently.
 */
export function NearExpiryDays(ctx: ModuleContext): number {
  try {
    const value = ctx.ports.settings.GetSettingOr<number>(NEAR_EXPIRY_SETTING_KEY, DEFAULT_NEAR_EXPIRY_DAYS);
    if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_NEAR_EXPIRY_DAYS) {
      return value;
    }
  } catch (error) {
    ctx.logger.Warn('inventory: settings unavailable, using default near-expiry window', {
      error: error instanceof Error ? error.message : 'unknown',
    });
  }
  return DEFAULT_NEAR_EXPIRY_DAYS;
}

/** Whole days from `fromDate` to `toDate` (both YYYY-MM-DD). Negative when `toDate` is earlier. */
export function DaysBetween(fromDate: string, toDate: string): number {
  return Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / MS_PER_DAY);
}

/** Builds a PHI-free audit event (IDs and field names only, G-06). */
export function BuildAudit(
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  outcome: AuditEventInput['outcome'] = 'success',
): AuditEventInput {
  return {
    action,
    entityType,
    entityId,
    outcome,
    summary,
    userId: actor.userId,
    username: actor.username,
    roleId: actor.roleId,
    sourceIp: actor.sourceIp,
  };
}
