import { AppError } from '../../../shared/http';
import type { Actor, ServiceRecord } from '../types/billing-types';
import type { CreateServiceInput, ListServicesQuery, UpdateServiceInput } from '../validation/billing-schemas';
import { BuildAudit, type BillingDeps } from './billing-deps';

/** US-BIL-001: service and price catalogue. Deactivating never touches invoice lines, which keep their snapshot. */
export class CatalogueService {
  constructor(private readonly deps: BillingDeps) {}

  Create(actor: Actor, input: CreateServiceInput): ServiceRecord {
    const { ctx, services } = this.deps;
    if (services.CodeExists(input.code)) {
      throw AppError.Conflict('DUPLICATE_SERVICE_CODE', 'A service with this code already exists');
    }
    const now = ctx.clock.NowIso();
    const record: ServiceRecord = {
      id: ctx.ids.NewId(),
      code: input.code,
      name: input.name,
      priceCents: input.priceCents,
      taxApplicable: input.taxApplicable,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    ctx.WithTransaction((db) => {
      services.Insert(record, db);
      ctx.ports.audit.Record(BuildAudit(actor, 'billing.service.create', 'service', record.id, 'service created'), db);
    });
    return record;
  }

  Update(actor: Actor, id: string, input: UpdateServiceInput): ServiceRecord {
    const { ctx, services } = this.deps;
    if (!services.FindById(id)) throw AppError.NotFound('Service not found');
    const fields = Object.keys(input).join(',');
    ctx.WithTransaction((db) => {
      services.Update(id, input, ctx.clock.NowIso(), db);
      ctx.ports.audit.Record(
        BuildAudit(actor, 'billing.service.update', 'service', id, `fields: ${fields}`),
        db,
      );
    });
    return this.Require(id);
  }

  Get(actor: Actor, id: string): ServiceRecord {
    const record = this.Require(id);
    this.deps.ctx.ports.audit.Record(BuildAudit(actor, 'billing.service.read', 'service', id, 'service read'));
    return record;
  }

  List(actor: Actor, query: ListServicesQuery): { rows: ServiceRecord[]; total: number } {
    const result = this.deps.services.List({
      q: query.q || undefined,
      activeOnly: query.active === 'true',
      page: query.page,
      pageSize: query.pageSize,
    });
    this.deps.ctx.ports.audit.Record(
      BuildAudit(actor, 'billing.service.list', 'service', null, `rows: ${result.rows.length}`),
    );
    return result;
  }

  private Require(id: string): ServiceRecord {
    const record = this.deps.services.FindById(id);
    if (!record) throw AppError.NotFound('Service not found');
    return record;
  }
}
