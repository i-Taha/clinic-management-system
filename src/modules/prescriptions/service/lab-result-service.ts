import { AppError } from '../../../shared/http';
import type { ResultValues } from '../repository/lab-repository';
import type { Actor, LabHistoryEntry, LabResultDto } from '../types/rx-types';
import type { LabResultInput } from '../validation/rx-schemas';
import { ParseResultDocument, PresentResult, type ResultDocument } from './lab-presenter';
import { BuildAudit, type RxDeps } from './rx-deps';
import { LabNumericMax } from './rx-settings';

const NUMERIC_CHARS = /^[-0-9.]+$/;

function IsPlainNumber(value: string): boolean {
  return NUMERIC_CHARS.test(value) && Number.isFinite(Number(value));
}

/** Manual lab result entry by a nurse (US-RX-005). The abnormal flag is entered by the user and never computed. */
export class LabResultService {
  constructor(private readonly deps: RxDeps) {}

  EnterResult(actor: Actor, orderId: string, input: LabResultInput): LabResultDto {
    const { ctx, labs } = this.deps;
    this.ValidateNumeric(input.result);
    const outcome = ctx.WithTransaction((db) => {
      const order = labs.FindOrder(db, orderId);
      if (!order) throw AppError.NotFound('Lab order not found');
      if (order.status === 'cancelled') throw AppError.Conflict('INVALID_STATE', 'A cancelled order cannot receive a result');
      const existing = labs.FindResult(db, orderId);
      const history = existing ? this.HistoryWithPrevious(existing) : [];
      const values = this.BuildValues(actor, input, history);
      const resultId = existing?.id ?? ctx.ids.NewId();
      if (existing) labs.UpdateResult(db, resultId, values);
      else labs.InsertResult(db, resultId, orderId, values);
      labs.SetOrderStatus(db, orderId, 'resulted');
      const action = existing ? 'lab.result.correct' : 'lab.result';
      ctx.ports.audit.Record(
        BuildAudit(actor, action, 'lab_order', orderId, `flag=${input.abnormalFlag};previousVersions=${history.length}`),
        db,
      );
      return PresentResult(labs, labs.FindResult(db, orderId)!);
    });
    ctx.Publish('LabResulted', { labOrderId: orderId });
    return outcome;
  }

  private BuildValues(actor: Actor, input: LabResultInput, history: LabHistoryEntry[]): ResultValues {
    return {
      resultDocument: JSON.stringify({ value: input.result, history } satisfies ResultDocument),
      unit: input.unit ?? null,
      referenceRange: input.referenceRange ?? null,
      abnormalFlag: input.abnormalFlag,
      comment: input.comment ?? null,
      enteredBy: actor.userId,
      enteredAt: this.deps.ctx.clock.NowIso(),
    };
  }

  /** Correction keeps the replaced value in the encrypted history (AC-RX-005-3). */
  private HistoryWithPrevious(existing: NonNullable<ReturnType<RxDeps['labs']['FindResult']>>): LabHistoryEntry[] {
    const { labs } = this.deps;
    const document = ParseResultDocument(labs.DecryptResultDocument(existing));
    return [
      ...document.history,
      {
        value: document.value,
        unit: existing.unit,
        referenceRange: existing.referenceRange,
        abnormalFlag: existing.abnormalFlag,
        comment: labs.DecryptResultComment(existing),
        enteredBy: existing.enteredBy,
        enteredAt: existing.enteredAt,
      },
    ];
  }

  /** Plain numbers must be between 0 and the configured maximum (data-quality bound, not a clinical range). */
  private ValidateNumeric(result: string): void {
    if (!IsPlainNumber(result)) return;
    const max = LabNumericMax(this.deps.ctx);
    const value = Number(result);
    if (value < 0 || value > max) {
      throw AppError.Validation('Validation failed', { result: [`A numeric result must be between 0 and ${max}`] });
    }
  }
}
