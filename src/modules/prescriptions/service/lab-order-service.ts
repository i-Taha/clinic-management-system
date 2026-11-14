import { AppError } from '../../../shared/http';
import type { Actor, LabOrderDto } from '../types/rx-types';
import type { CreateLabOrderInput, ListLabOrdersQuery } from '../validation/rx-schemas';
import { PresentOrder } from './lab-presenter';
import { BuildAudit, Dependency, type RxDeps } from './rx-deps';
import { LabTestNames } from './rx-settings';

/** Lab orders (US-RX-004): visit-linked, test chosen from the configurable list (BR-RX-07). */
export class LabOrderService {
  constructor(private readonly deps: RxDeps) {}

  Order(actor: Actor, input: CreateLabOrderInput): LabOrderDto {
    const { ctx, externals, labs } = this.deps;
    const testName = this.ResolveTestName(input.testName);
    const patientId = Dependency(ctx, 'visit', () => externals.GetVisitPatientId(input.visitId));
    if (!patientId) throw AppError.NotFound('Visit not found');
    if (!Dependency(ctx, 'visit', () => externals.IsVisitOpen(input.visitId))) {
      throw AppError.Conflict('VISIT_CLOSED', 'The visit is closed; lab orders can only be added to an open visit');
    }
    const id = ctx.ids.NewId();
    return ctx.WithTransaction((db) => {
      labs.InsertOrder(db, {
        id,
        visitId: input.visitId,
        patientId,
        testName,
        priority: input.priority,
        notes: input.notes ?? null,
        orderedBy: actor.userId,
        orderedAt: ctx.clock.NowIso(),
      });
      ctx.ports.audit.Record(BuildAudit(actor, 'lab.order', 'lab_order', id, `priority=${input.priority}`), db);
      return PresentOrder(labs, labs.FindOrder(db, id)!, null);
    });
  }

  /** Only an order that has no result yet can be cancelled. */
  Cancel(actor: Actor, id: string): LabOrderDto {
    const { ctx, labs } = this.deps;
    return ctx.WithTransaction((db) => {
      const row = labs.FindOrder(db, id);
      if (!row) throw AppError.NotFound('Lab order not found');
      if (row.status !== 'ordered') throw AppError.Conflict('INVALID_STATE', 'Only orders without a result can be cancelled');
      labs.SetOrderStatus(db, id, 'cancelled');
      ctx.ports.audit.Record(BuildAudit(actor, 'lab.cancel', 'lab_order', id, 'status=cancelled'), db);
      return PresentOrder(labs, labs.FindOrder(db, id)!, null);
    });
  }

  List(actor: Actor, query: ListLabOrdersQuery): LabOrderDto[] {
    const { ctx, labs } = this.deps;
    return ctx.WithTransaction((db) => {
      const rows = labs.ListOrders(db, query);
      ctx.ports.audit.Record(BuildAudit(actor, 'lab.read', 'lab_order', null, `count=${rows.length}`), db);
      return rows.map((row) => PresentOrder(labs, row, labs.FindResult(db, row.id)));
    });
  }

  /** Names offered by the order form. */
  ListTests(): string[] {
    return LabTestNames(this.deps.ctx);
  }

  private ResolveTestName(requested: string): string {
    const wanted = requested.trim().toLowerCase();
    const match = LabTestNames(this.deps.ctx).find((name) => name.toLowerCase() === wanted);
    if (!match) {
      throw AppError.Validation('Validation failed', { testName: ['Choose a test from the configured lab test list'] });
    }
    return match;
  }
}
