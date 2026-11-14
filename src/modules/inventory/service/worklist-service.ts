import type { PrescriptionLineForDispense } from '../../../shared/contracts';
import type { Actor, IssuedLinesSource, WorklistLine, WorklistView } from '../types/inventory-types';
import { BuildAudit, Today, type InventoryDeps } from './inventory-deps';

const CACHE_TTL_MS = 10_000;
const DISPENSABLE: ReadonlyArray<PrescriptionLineForDispense['prescriptionStatus']> = ['issued', 'partially_dispensed'];

function HasIssuedLines(port: unknown): port is IssuedLinesSource {
  return typeof (port as Partial<IssuedLinesSource> | null)?.ListIssuedLinesForDispense === 'function';
}

/** Dispense worklist: issued prescription lines from RX (via the port) enriched with INV stock. */
export class WorklistService {
  private cache: { at: number; view: WorklistView } | null = null;

  constructor(private readonly deps: InventoryDeps) {}

  /** Called by the PrescriptionIssued subscriber and after each dispense, so the next read is fresh. */
  Invalidate(): void {
    this.cache = null;
  }

  Get(actor: Actor): WorklistView {
    const { ctx } = this.deps;
    const nowMs = ctx.clock.Now().getTime();
    if (!this.cache || nowMs - this.cache.at > CACHE_TTL_MS || nowMs < this.cache.at) {
      this.cache = { at: nowMs, view: this.Build() };
    }
    ctx.ports.audit.Record(
      BuildAudit(actor, 'inventory.worklist.read', 'dispense_worklist', null, `lines: ${this.cache.view.lines.length}`),
    );
    return this.cache.view;
  }

  private Build(): WorklistView {
    const { ctx, items } = this.deps;
    const port: unknown = ctx.ports.prescriptionReader;
    if (!HasIssuedLines(port)) return { available: false, lines: [] };
    let source: PrescriptionLineForDispense[];
    try {
      source = port.ListIssuedLinesForDispense();
    } catch (error) {
      ctx.logger.Warn('inventory: prescriptions unavailable for worklist', {
        error: error instanceof Error ? error.message : 'unknown',
      });
      return { available: false, lines: [] };
    }
    const today = Today(ctx);
    const lines: WorklistLine[] = source
      .filter((line) => DISPENSABLE.includes(line.prescriptionStatus) && line.quantity > line.dispensedQuantity)
      .map((line) => {
        const item = line.itemId ? items.FindById(line.itemId, today) : null;
        return {
          ...line,
          itemName: item?.name ?? null,
          availableQuantity: item ? item.availableQuantity : null,
          remainingQuantity: line.quantity - line.dispensedQuantity,
        };
      });
    return { available: true, lines };
  }
}
