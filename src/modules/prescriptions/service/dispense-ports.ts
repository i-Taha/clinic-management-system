import type {
  PrescriptionDispenseCallbackPort,
  PrescriptionLineForDispense,
  PrescriptionReaderPort,
} from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import { AppError } from '../../../shared/http';
import type { Actor, LineRow, PrescriptionStatus } from '../types/rx-types';
import { BuildAudit, type RxDeps } from './rx-deps';

const DISPENSABLE: readonly PrescriptionStatus[] = ['issued', 'partially_dispensed'];
const SYSTEM_ACTOR: Actor = {
  userId: 'system',
  username: 'inventory',
  roleId: 'system',
  sourceIp: null,
  permissions: [],
  breakGlassId: null,
};

/** Status of a prescription from the dispensed quantities of its lines. */
export function StatusFromLines(lines: readonly Pick<LineRow, 'quantity' | 'dispensedQuantity'>[]): PrescriptionStatus {
  if (lines.length > 0 && lines.every((line) => line.dispensedQuantity >= line.quantity)) return 'dispensed';
  return lines.some((line) => line.dispensedQuantity > 0) ? 'partially_dispensed' : 'issued';
}

/** Ports PROVIDED by RX to INV (US-INV-004). They carry no user context, so reads here are not audited (INV audits). */
export class DispensePorts {
  constructor(private readonly deps: RxDeps) {}

  readonly reader: PrescriptionReaderPort = {
    GetPrescriptionLineForDispense: (lineId) => {
      const { ctx, prescriptions } = this.deps;
      const line = prescriptions.FindLine(ctx.db, lineId);
      if (!line) return null;
      const rx = prescriptions.FindById(ctx.db, line.prescriptionId);
      return rx ? this.ToDispenseLine(line, rx.patientId, rx.status) : null;
    },
    ListIssuedLinesForDispense: () =>
      this.deps.prescriptions
        .ListAwaitingDispense(this.deps.ctx.db)
        .map((row) => this.ToDispenseLine(row, row.patientId, row.prescriptionStatus)),
  };

  /**
   * Runs on the db handle INV passes (INV's transaction): throws on over-dispensing, updates the line and the
   * prescription status issued -> partially_dispensed -> dispensed. Draft and cancelled prescriptions are refused.
   */
  readonly callback: PrescriptionDispenseCallbackPort = {
    ApplyDispensedQuantity: (lineId, quantity, db) => this.Apply(lineId, quantity, db),
  };

  /** Recomputes the prescription status from its lines; idempotent (used by the DispensationRecorded consumer). */
  Reconcile(lineId: string): boolean {
    const { ctx, prescriptions } = this.deps;
    const line = prescriptions.FindLine(ctx.db, lineId);
    if (!line) return false;
    const rx = prescriptions.FindById(ctx.db, line.prescriptionId);
    if (!rx || rx.status === 'draft' || rx.status === 'cancelled') return false;
    const expected = StatusFromLines(prescriptions.FindLines(ctx.db, rx.id));
    if (expected === rx.status) return false;
    prescriptions.SetStatus(ctx.db, rx.id, expected, ctx.clock.NowIso());
    return true;
  }

  private Apply(lineId: string, quantity: number, db: Db): void {
    const { ctx, prescriptions } = this.deps;
    if (!Number.isInteger(quantity) || quantity < 1) throw AppError.Validation('Quantity must be a whole number of at least 1');
    const line = prescriptions.FindLine(db, lineId);
    if (!line) throw AppError.NotFound('Prescription line not found');
    const rx = prescriptions.FindById(db, line.prescriptionId);
    if (!rx || !DISPENSABLE.includes(rx.status)) {
      throw AppError.Conflict('INVALID_STATE', 'Only issued prescriptions can be dispensed');
    }
    if (line.dispensedQuantity + quantity > line.quantity) {
      throw AppError.Conflict('OVER_DISPENSING', 'Dispensed quantity would exceed the prescribed quantity');
    }
    prescriptions.SetDispensed(db, lineId, line.dispensedQuantity + quantity);
    const status = StatusFromLines(prescriptions.FindLines(db, rx.id));
    prescriptions.SetStatus(db, rx.id, status, ctx.clock.NowIso());
    ctx.ports.audit.Record(
      BuildAudit(SYSTEM_ACTOR, 'rx.dispense.applied', 'prescription', rx.id, `line=${lineId};status=${status}`),
      db,
    );
  }

  private ToDispenseLine(line: LineRow, patientId: string, status: PrescriptionStatus): PrescriptionLineForDispense {
    return {
      lineId: line.id,
      prescriptionId: line.prescriptionId,
      patientId,
      itemId: line.itemId,
      drugName: line.drugName,
      quantity: line.quantity,
      dispensedQuantity: line.dispensedQuantity,
      prescriptionStatus: status,
    };
  }
}
