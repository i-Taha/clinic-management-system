import { AppError } from '../../../shared/http';
import type { Db } from '../../../shared/db';
import type { CancelInput, CheckInput, CreatePrescriptionInput, IssueInput, UpdatePrescriptionInput } from '../validation/rx-schemas';
import type { Actor, LineInput, PrescriptionDto, PrescriptionRow, RxWarning, WarningCheckResult } from '../types/rx-types';
import type { AllergyCheckService } from './allergy-check-service';
import { ResolveDrugNames, ResolveLines } from './line-resolver';
import { PresentPrescription } from './prescription-presenter';
import { BuildAudit, Dependency, ViewerOf, type RxDeps } from './rx-deps';

/** Create/edit/issue/cancel of prescriptions (US-RX-001, US-RX-002). One transaction per write, audit inside it. */
export class PrescriptionService {
  constructor(
    private readonly deps: RxDeps,
    private readonly checker: AllergyCheckService,
  ) {}

  /** Advisory check without saving anything (POST /prescriptions/check). Never blocks (G-09). */
  Check(actor: Actor, input: CheckInput): WarningCheckResult {
    const { ctx, externals } = this.deps;
    const patientId = input.patientId ?? Dependency(ctx, 'visit', () => externals.GetVisitPatientId(input.visitId as string));
    if (!patientId) throw AppError.NotFound('Visit not found');
    const exists = Dependency(ctx, 'patient', () => externals.GetAllergies(patientId, ViewerOf(actor)));
    if (!exists) throw AppError.NotFound('Patient not found');
    const result = this.checker.Check(
      actor,
      patientId,
      ResolveDrugNames(ctx, externals, input.lines),
      input.excludePrescriptionId ?? null,
    );
    ctx.ports.audit.Record(BuildAudit(actor, 'rx.check', 'patient', patientId, `warnings=${result.warnings.length}`));
    return result;
  }

  CreateDraft(actor: Actor, input: CreatePrescriptionInput): PrescriptionDto {
    const { ctx, prescriptions } = this.deps;
    const doctorId = this.RequireDoctor(actor);
    const patientId = this.RequireOpenVisit(input.visitId);
    const lines = ResolveLines(this.deps.ctx, this.deps.externals, input.lines);
    const overrideReason = this.RequireOverrideIfWarned(actor, patientId, lines, null, input.overrideReason, 'rx.create');
    const id = ctx.ids.NewId();
    const dto = ctx.WithTransaction((db) => {
      const now = ctx.clock.NowIso();
      prescriptions.InsertPrescription(db, { id, visitId: input.visitId, patientId, doctorId, notes: input.notes ?? null, createdBy: actor.userId, now });
      this.InsertLines(db, id, lines);
      ctx.ports.audit.Record(BuildAudit(actor, 'rx.create', 'prescription', id, `status=draft;lines=${lines.length}`), db);
      if (overrideReason) this.RecordOverride(db, actor, id, overrideReason, now);
      return this.Load(db, id);
    });
    return dto;
  }

  Update(actor: Actor, id: string, input: UpdatePrescriptionInput): PrescriptionDto {
    const { ctx, prescriptions } = this.deps;
    const row = this.RequireOwnDraft(actor, id);
    this.RequireOpenVisit(row.visitId);
    const lines = input.lines ? ResolveLines(this.deps.ctx, this.deps.externals, input.lines) : null;
    const overrideReason = lines
      ? this.RequireOverrideIfWarned(actor, row.patientId, lines, id, input.overrideReason, 'rx.update')
      : undefined;
    return ctx.WithTransaction((db) => {
      const now = ctx.clock.NowIso();
      prescriptions.UpdateDraft(db, id, input.notes, now);
      if (lines) {
        prescriptions.DeleteLines(db, id);
        this.InsertLines(db, id, lines);
      }
      const fields = [input.notes !== undefined ? 'notes' : '', lines ? 'lines' : ''].filter(Boolean).join(',');
      ctx.ports.audit.Record(BuildAudit(actor, 'rx.update', 'prescription', id, `fields=${fields}`), db);
      if (overrideReason) this.RecordOverride(db, actor, id, overrideReason, now);
      return this.Load(db, id);
    });
  }

  Issue(actor: Actor, id: string, input: IssueInput): PrescriptionDto {
    const { ctx, prescriptions } = this.deps;
    const row = this.RequireOwnDraft(actor, id);
    this.RequireOpenVisit(row.visitId);
    const lines = prescriptions.FindLines(ctx.db, id);
    if (lines.length === 0) throw AppError.BusinessRule('BR-RX-05', 'A prescription needs at least one line');
    const stored = prescriptions.DecryptOverrideReason(row);
    const overrideReason = this.RequireOverrideIfWarned(actor, row.patientId, lines, id, input.overrideReason ?? stored ?? undefined, 'rx.issue');
    const dto = ctx.WithTransaction((db) => {
      const now = ctx.clock.NowIso();
      prescriptions.MarkIssued(db, id, now);
      ctx.ports.audit.Record(BuildAudit(actor, 'rx.issue', 'prescription', id, `status=issued;lines=${lines.length}`), db);
      if (overrideReason && overrideReason !== stored) this.RecordOverride(db, actor, id, overrideReason, now);
      return this.Load(db, id);
    });
    ctx.Publish('PrescriptionIssued', { prescriptionId: id, patientId: row.patientId });
    return dto;
  }

  Cancel(actor: Actor, id: string, input: CancelInput): PrescriptionDto {
    const { ctx, prescriptions } = this.deps;
    // Ownership is checked before the transaction so a denial audit row is not rolled back with it (F-06).
    this.RequireOwn(actor, prescriptions.FindById(ctx.db, id));
    const dto = ctx.WithTransaction((db) => {
      const row = this.RequireOwn(actor, prescriptions.FindById(db, id));
      if (row.status !== 'draft' && row.status !== 'issued') {
        throw AppError.Conflict('INVALID_STATE', 'Only draft or not-yet-dispensed prescriptions can be cancelled');
      }
      prescriptions.MarkCancelled(db, id, input.reason, ctx.clock.NowIso());
      ctx.ports.audit.Record(
        BuildAudit(actor, 'rx.cancel', 'prescription', id, `from=${row.status};to=cancelled`, 'success', input.reason),
        db,
      );
      return this.Load(db, id);
    });
    ctx.Publish('PrescriptionCancelled', { prescriptionId: id });
    return dto;
  }

  private RequireDoctor(actor: Actor): string {
    const staffId = Dependency(this.deps.ctx, 'staff', () => this.deps.externals.FindDoctorStaffId(actor.userId));
    if (!staffId) {
      // F-06: service-level denial is audited (IDs only).
      this.deps.ctx.ports.audit.Record(BuildAudit(actor, 'rx.denied', 'prescription', null, 'actor is not a prescribing doctor', 'denied'));
      throw AppError.Forbidden('Only a doctor with a staff profile can prescribe');
    }
    return staffId;
  }

  /** BR-RX-01: one visit, one prescribing doctor; only that doctor changes the prescription. */
  private RequireOwn(actor: Actor, row: PrescriptionRow | null): PrescriptionRow {
    if (!row) throw AppError.NotFound('Prescription not found');
    if (this.RequireDoctor(actor) !== row.doctorId) {
      this.deps.ctx.ports.audit.Record(BuildAudit(actor, 'rx.denied', 'prescription', row.id, 'not the prescribing doctor', 'denied'));
      throw AppError.Forbidden('Only the prescribing doctor can change this prescription');
    }
    return row;
  }

  private RequireOwnDraft(actor: Actor, id: string): PrescriptionRow {
    const row = this.RequireOwn(actor, this.deps.prescriptions.FindById(this.deps.ctx.db, id));
    if (row.status !== 'draft') throw AppError.Conflict('INVALID_STATE', 'Only draft prescriptions can be edited or issued');
    return row;
  }

  /** The visit must exist and be open (US-RX-001); returns its patient. */
  private RequireOpenVisit(visitId: string): string {
    const { ctx, externals } = this.deps;
    const patientId = Dependency(ctx, 'visit', () => externals.GetVisitPatientId(visitId));
    if (!patientId) throw AppError.NotFound('Visit not found');
    if (!Dependency(ctx, 'visit', () => externals.IsVisitOpen(visitId))) {
      throw AppError.Conflict('VISIT_CLOSED', 'The visit is closed; prescriptions can only be changed on an open visit');
    }
    return patientId;
  }

  /**
   * Advisory warnings (G-09): when any exist the doctor must give a reason to continue (BR-RX-02). Returns the reason
   * to store, or undefined when there was nothing to override. Without a reason: audited denial and 409 ALLERGY_WARNING.
   */
  private RequireOverrideIfWarned(
    actor: Actor,
    patientId: string,
    lines: ReadonlyArray<{ itemId?: string | null | undefined; drugName: string }>,
    excludeId: string | null,
    reason: string | undefined,
    action: string,
  ): string | undefined {
    const { warnings } = this.checker.Check(actor, patientId, lines, excludeId);
    if (warnings.length === 0) return undefined;
    if (reason) return reason;
    this.deps.ctx.ports.audit.Record(
      BuildAudit(actor, action, 'prescription', null, `blocked=advisory_warning;count=${warnings.length}`, 'denied'),
    );
    throw this.WarningError(warnings);
  }

  private WarningError(warnings: RxWarning[]): AppError {
    return AppError.Conflict('ALLERGY_WARNING', 'Advisory warnings found. Record a reason to continue.', { warnings });
  }

  private RecordOverride(db: Db, actor: Actor, id: string, reason: string, now: string): void {
    this.deps.prescriptions.SetOverrideReason(db, id, reason, now);
    this.deps.ctx.ports.audit.Record(
      BuildAudit(actor, 'rx.override', 'prescription', id, 'advisory warning acknowledged', 'success', reason),
      db,
    );
  }

  private InsertLines(db: Db, prescriptionId: string, lines: readonly LineInput[]): void {
    const { ctx, prescriptions } = this.deps;
    lines.forEach((line, index) => {
      prescriptions.InsertLine(db, {
        id: ctx.ids.NewId(),
        prescriptionId,
        lineNo: index + 1,
        itemId: line.itemId ?? null,
        drugName: line.drugName,
        strength: line.strength ?? null,
        dose: line.dose,
        frequency: line.frequency,
        durationDays: line.durationDays,
        quantity: line.quantity,
        instructions: line.instructions ?? null,
      });
    });
  }

  private Load(db: Db, id: string): PrescriptionDto {
    const { prescriptions } = this.deps;
    const row = prescriptions.FindById(db, id) as PrescriptionRow;
    return PresentPrescription(prescriptions, row, prescriptions.FindLines(db, id), true);
  }
}
