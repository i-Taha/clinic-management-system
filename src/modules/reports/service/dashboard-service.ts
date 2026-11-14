import type { AuditPort } from '../../../shared/contracts';
import { AppError } from '../../../shared/http';
import type { Actor, DashboardView, Widget } from '../types/report-types';
import { IsDoctorScoped, WIDGET_BUILDERS, type WidgetContext } from './dashboard-widgets';
import { WidgetsForRole } from './report-access';
import { Today, type ReportDeps } from './report-support';

export const DASHBOARD_TTL_MS = 30_000;

interface CacheEntry {
  expiresAt: number;
  view: Omit<DashboardView, 'cached'>;
}

/** US-RPT-001: role-based dashboards with a 30 s cache that events invalidate (architecture 3.2). */
export class DashboardService {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly deps: ReportDeps,
    private readonly audit: AuditPort,
  ) {}

  /** Drops every cached dashboard (called by the invalidation events; idempotent). */
  Invalidate(): void {
    this.cache.clear();
  }

  /** Widgets of the caller's role. Doctor dashboards are per user (own data), the others are shared per role. */
  Get(actor: Actor): DashboardView {
    const key = IsDoctorScoped(actor.roleId) ? `${actor.roleId}:${actor.userId}` : actor.roleId;
    const now = this.deps.clock.Now().getTime();
    const hit = this.cache.get(key);
    if (hit && hit.expiresAt > now) return { ...hit.view, cached: true };
    const widgets = WidgetsForRole(actor.roleId).flatMap((id) => {
      const widget = this.Build(id, actor);
      return widget ? [widget] : [];
    });
    const view = {
      roleId: actor.roleId,
      generatedAt: this.deps.clock.NowIso(),
      ttlSeconds: DASHBOARD_TTL_MS / 1000,
      widgets,
    };
    this.cache.set(key, { expiresAt: now + DASHBOARD_TTL_MS, view });
    return { ...view, cached: false };
  }

  /** One widget; 403 (audited) when the caller's role does not have it (AC-RPT-001-2). */
  GetWidget(actor: Actor, widgetId: string): Widget {
    if (!WidgetsForRole(actor.roleId).includes(widgetId)) {
      this.audit.Record({
        action: 'report.denied',
        outcome: 'denied',
        entityType: 'widget',
        entityId: widgetId.slice(0, 40),
        summary: `role ${actor.roleId} may not read widget ${widgetId.slice(0, 40)}`,
        userId: actor.userId,
        username: actor.username,
        roleId: actor.roleId,
        sourceIp: actor.sourceIp,
      });
      throw AppError.Forbidden();
    }
    const widget = this.Build(widgetId, actor);
    if (!widget) throw AppError.NotFound('Widget not found');
    return widget;
  }

  private Build(id: string, actor: Actor): Widget | null {
    const builder = WIDGET_BUILDERS[id];
    if (!builder) return null;
    const context: WidgetContext = { deps: this.deps, actor, today: Today(this.deps.clock) };
    return builder(context);
  }
}
