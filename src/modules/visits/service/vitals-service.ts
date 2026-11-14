import { AppError, type FieldErrors } from '../../../shared/http';
import type { Actor, VitalsInput, VitalsRow } from '../types/visit-types';
import type { VitalsBody } from '../validation/visit-schemas';
import { BuildAudit, RequireOpenVisit, type VisDeps } from './vis-deps';
import { DescribeRange, ReadVitalLimits, VITAL_NAMES } from './vitals-limits';

export class VitalsService {
  constructor(private readonly deps: VisDeps) {}

  /** US-VIS-001 / G-11: every supplied value must be within the configured limits (boundaries inclusive). */
  RecordVitals(actor: Actor, visitId: string, body: VitalsBody): VitalsRow {
    const { ctx, vitals } = this.deps;
    RequireOpenVisit(this.deps, visitId);
    const input = this.ValidateLimits(body);
    const id = ctx.ids.NewId();
    ctx.WithTransaction((db) => {
      vitals.Insert(id, visitId, input, actor.userId, ctx.clock.NowIso());
      const names = VITAL_NAMES.filter((name) => input[name] !== null).join(', ');
      ctx.ports.audit.Record(BuildAudit(actor, 'vitals.recorded', 'visit_vitals', id, `visit ${visitId}; fields: ${names}`), db);
    });
    return vitals.FindById(id) as VitalsRow;
  }

  private ValidateLimits(body: VitalsBody): VitalsInput {
    const limits = ReadVitalLimits(this.deps.ctx);
    const errors: FieldErrors = {};
    const input = {} as VitalsInput;
    let supplied = 0;
    for (const name of VITAL_NAMES) {
      const value = body[name];
      input[name] = value ?? null;
      if (value === undefined) continue;
      supplied += 1;
      if (value < limits[name].min || value > limits[name].max) errors[name] = [DescribeRange(limits[name])];
    }
    if (supplied === 0) errors._ = ['enter at least one vital sign'];
    if (Object.keys(errors).length > 0) throw AppError.Validation('Some vital signs are outside the allowed range', errors);
    return input;
  }
}
