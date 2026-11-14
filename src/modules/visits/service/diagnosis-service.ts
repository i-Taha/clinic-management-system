import { AppError } from '../../../shared/http';
import type { Actor, DiagnosisDto, Icd10Entry } from '../types/visit-types';
import type { AddDiagnosisInput } from '../validation/visit-schemas';
import { BuildAudit, RequireOpenVisit, RequireVisit, type VisDeps } from './vis-deps';
import { ToDiagnosisDto } from './visit-mapper';

export class DiagnosisService {
  constructor(private readonly deps: VisDeps) {}

  /** AC-VIS-002: search the local ICD-10 subset by code or text. Reference data, so not a PHI read. */
  SearchIcd10(query: string): Icd10Entry[] {
    return query.trim() === '' ? [] : this.deps.icd10.Search(query);
  }

  ListForVisit(actor: Actor, visitId: string): DiagnosisDto[] {
    const { ctx, diagnoses } = this.deps;
    RequireVisit(this.deps, visitId);
    const rows = diagnoses.ListForVisit(visitId);
    ctx.ports.audit.Record(BuildAudit(actor, 'diagnosis.read', 'visit', visitId, `${rows.length} diagnoses`), ctx.db);
    return rows.map((row) => ToDiagnosisDto(this.deps, row));
  }

  /** Only codes of the local list are accepted (BR-VIS-03). Marking primary demotes the previous primary. */
  AddDiagnosis(actor: Actor, visitId: string, input: AddDiagnosisInput): DiagnosisDto {
    const { ctx, diagnoses, icd10 } = this.deps;
    RequireOpenVisit(this.deps, visitId);
    const code = icd10.FindActive(input.icd10Code);
    if (!code) throw AppError.Validation('Validation failed', { icd10Code: ['Select a diagnosis code from the list.'] });
    if (diagnoses.FindByCode(visitId, code.code)) {
      throw AppError.Conflict('CONFLICT', 'This diagnosis is already on the visit');
    }
    const id = ctx.ids.NewId();
    ctx.WithTransaction((db) => {
      if (input.isPrimary) diagnoses.ClearPrimary(visitId);
      diagnoses.Insert({ id, visitId, icd10Code: code.code, isPrimary: input.isPrimary, comment: input.comment, createdBy: actor.userId, createdAt: ctx.clock.NowIso() });
      ctx.ports.audit.Record(BuildAudit(actor, 'diagnosis.added', 'diagnosis', id, `visit ${visitId}; code ${code.code}; primary ${input.isPrimary}`), db);
    });
    return ToDiagnosisDto(this.deps, diagnoses.FindById(id) as NonNullable<ReturnType<typeof diagnoses.FindById>>);
  }

  /** Makes one diagnosis the single primary of its visit. */
  SetPrimary(actor: Actor, visitId: string, diagnosisId: string): DiagnosisDto {
    const { ctx, diagnoses } = this.deps;
    RequireOpenVisit(this.deps, visitId);
    const existing = this.RequireOnVisit(visitId, diagnosisId);
    ctx.WithTransaction((db) => {
      diagnoses.ClearPrimary(visitId);
      diagnoses.MarkPrimary(existing.id);
      ctx.ports.audit.Record(BuildAudit(actor, 'diagnosis.primary_set', 'diagnosis', existing.id, `visit ${visitId}`), db);
    });
    return ToDiagnosisDto(this.deps, diagnoses.FindById(existing.id) as NonNullable<typeof existing>);
  }

  /** Removal is allowed while the visit is open (API specification); audited. */
  RemoveDiagnosis(actor: Actor, visitId: string, diagnosisId: string): void {
    const { ctx, diagnoses } = this.deps;
    RequireOpenVisit(this.deps, visitId);
    const existing = this.RequireOnVisit(visitId, diagnosisId);
    ctx.WithTransaction((db) => {
      diagnoses.Delete(existing.id);
      ctx.ports.audit.Record(BuildAudit(actor, 'diagnosis.removed', 'diagnosis', existing.id, `visit ${visitId}; code ${existing.icd10Code}`), db);
    });
  }

  private RequireOnVisit(visitId: string, diagnosisId: string) {
    const existing = this.deps.diagnoses.FindById(diagnosisId);
    if (!existing || existing.visitId !== visitId) throw AppError.NotFound('Diagnosis not found');
    return existing;
  }
}
