import { createHash } from 'node:crypto';
import type { PrescriptionLineForDispense } from '../../../shared/contracts';
import { AppError } from '../../../shared/http';
import type { Actor, DispenseResult, DispensationRow } from '../types/inventory-types';
import type { DispenseInput } from '../validation/stock-schemas';
import type { AlertService } from './alert-service';
import { BuildAudit, Today, type InventoryDeps } from './inventory-deps';
import type { StockService } from './stock-service';
import type { WorklistService } from './worklist-service';

const MAX_SPLITS = 50;
const DISPENSABLE_STATUSES: ReadonlyArray<PrescriptionLineForDispense['prescriptionStatus']> = [
  'issued',
  'partially_dispensed',
];

/**
 * Deterministic UUID-shaped id from (user, idempotency key, split index). Because it is the primary key of the
 * dispensation row, a repeated request with the same key cannot create a second dispensation, even after a restart,
 * and no schema change is needed.
 */
export function DeriveDispensationId(userId: string, key: string, index: number): string {
  const hex = createHash('sha256').update(`${userId}|${key}|${index}`).digest('hex');
  const variant = (8 + (Number.parseInt(hex.charAt(16), 16) & 3)).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export class DispenseService {
  constructor(
    private readonly deps: InventoryDeps,
    private readonly stock: StockService,
    private readonly alerts: AlertService,
    private readonly worklist: WorklistService,
  ) {}

  /**
   * Dispenses against a prescription line (US-INV-004): validates through PrescriptionReaderPort, picks stock FEFO,
   * and in ONE transaction writes movement + dispensation + batch decrement + RX callback + audit. Events follow commit.
   */
  Dispense(actor: Actor, input: DispenseInput, idempotencyKey?: string): DispenseResult {
    let result: DispenseResult;
    try {
      result = this.DispenseOnce(actor, input, idempotencyKey);
    } catch (error) {
      if (error instanceof AppError) this.AuditBlocked(actor, input, error);
      throw error;
    }
    if (!result.replayed) {
      for (const row of result.dispensations) {
        this.deps.ctx.Publish('DispensationRecorded', {
          dispensationId: row.id,
          prescriptionLineId: row.prescriptionLineId,
          quantity: row.quantity,
        });
      }
      this.alerts.Refresh();
      this.worklist.Invalidate();
    }
    return result;
  }

  private DispenseOnce(actor: Actor, input: DispenseInput, key?: string): DispenseResult {
    const { ctx } = this.deps;
    if (key) {
      const replay = this.FindReplay(actor, input, key);
      if (replay) return replay;
    }
    return ctx.WithTransaction((db) => {
      const line = this.ValidateLine(input);
      const itemId = line.itemId as string;
      const picks = this.stock.PickBatches(itemId, input.quantity, input.batchId);
      const now = ctx.clock.NowIso();
      const rows: DispensationRow[] = [];
      picks.forEach((pick, index) => {
        const movementId = ctx.ids.NewId();
        if (!this.deps.batches.ChangeQuantity(pick.batch.id, -pick.quantity)) {
          throw AppError.Conflict('INSUFFICIENT_STOCK', 'Insufficient stock');
        }
        this.deps.movements.Insert({
          id: movementId,
          itemId,
          batchId: pick.batch.id,
          movementType: 'dispense',
          quantityDelta: -pick.quantity,
          reason: null,
          refType: 'prescription_line',
          refId: line.lineId,
          performedBy: actor.userId,
          occurredAt: now,
        });
        const row: DispensationRow = {
          id: key ? DeriveDispensationId(actor.userId, key, index) : ctx.ids.NewId(),
          prescriptionLineId: line.lineId,
          batchId: pick.batch.id,
          stockMovementId: movementId,
          quantity: pick.quantity,
          dispensedBy: actor.userId,
          dispensedAt: now,
        };
        this.deps.dispensations.Insert(row);
        rows.push(row);
      });
      ctx.ports.prescriptionDispenseCallback.ApplyDispensedQuantity(line.lineId, input.quantity, db);
      ctx.ports.audit.Record(
        BuildAudit(
          actor,
          'inventory.dispense',
          'prescription_line',
          line.lineId,
          `dispensed ${input.quantity} from ${rows.length} batch(es)`,
        ),
        db,
      );
      return { dispensations: rows, totalQuantity: input.quantity, replayed: false };
    });
  }

  /** Rules BR-INV-03, -06, -07 on the prescription line returned by RX. */
  private ValidateLine(input: DispenseInput): PrescriptionLineForDispense {
    const { ctx, items } = this.deps;
    const line = ctx.ports.prescriptionReader.GetPrescriptionLineForDispense(input.prescriptionLineId);
    if (!line) {
      throw AppError.BusinessRule('BR-INV-03', 'Dispensing requires a valid prescription line');
    }
    if (!DISPENSABLE_STATUSES.includes(line.prescriptionStatus)) {
      throw new AppError(409, 'INVALID_STATE', `Prescription is ${line.prescriptionStatus} and cannot be dispensed`);
    }
    if (!line.itemId) {
      throw AppError.BusinessRule('BR-INV-03', 'The prescription line is not linked to a catalogue item');
    }
    const item = items.FindById(line.itemId, Today(ctx));
    if (!item) throw AppError.BusinessRule('BR-INV-03', 'The prescribed item is not in the catalogue');
    if (item.isControlled === 1) {
      throw AppError.BusinessRule('BR-INV-06', 'Controlled items cannot be dispensed in this version');
    }
    const remaining = line.quantity - line.dispensedQuantity;
    if (input.quantity > remaining) {
      throw AppError.BusinessRule(
        'BR-INV-07',
        `Quantity exceeds the prescribed amount still to dispense (${remaining} remaining)`,
      );
    }
    return line;
  }

  /** Returns the earlier result when the same user repeats the same request with the same key. */
  private FindReplay(actor: Actor, input: DispenseInput, key: string): DispenseResult | null {
    const rows: DispensationRow[] = [];
    for (let index = 0; index < MAX_SPLITS; index += 1) {
      const found = this.deps.dispensations.FindById(DeriveDispensationId(actor.userId, key, index));
      if (!found) break;
      rows.push(found);
    }
    if (rows.length === 0) return null;
    const total = rows.reduce((sum, row) => sum + row.quantity, 0);
    if (rows.some((row) => row.prescriptionLineId !== input.prescriptionLineId) || total !== input.quantity) {
      throw AppError.Conflict('IDEMPOTENCY_KEY_REUSED', 'This Idempotency-Key was already used for a different request');
    }
    return { dispensations: rows, totalQuantity: total, replayed: true };
  }

  /** Blocked attempts are audited AFTER the rollback so the denial row survives (G-14). */
  private AuditBlocked(actor: Actor, input: DispenseInput, error: AppError): void {
    try {
      this.deps.ctx.ports.audit.Record(
        BuildAudit(
          actor,
          'inventory.dispense',
          'prescription_line',
          input.prescriptionLineId.slice(0, 64),
          `blocked: ${error.code}`,
          'failure',
        ),
      );
    } catch (auditError) {
      this.deps.ctx.logger.Error('inventory: could not audit blocked dispense', {
        error: auditError instanceof Error ? auditError.message : 'unknown',
      });
    }
  }
}
