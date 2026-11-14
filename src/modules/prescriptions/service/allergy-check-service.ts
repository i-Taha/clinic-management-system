import type { ModuleContext } from '../../../shared/module-api';
import type { PrescriptionRepository } from '../repository/prescription-repository';
import type { Actor, RxWarning, WarningCheckResult } from '../types/rx-types';
import type { RxExternals } from './external-ports';
import { Dependency, ViewerOf } from './rx-deps';
import { AllergenMatchesDrug, IsSameDrug } from './text-match';

const MS_PER_DAY = 86_400_000;

type CheckLine = { itemId?: string | null | undefined; drugName: string };

/**
 * Advisory allergy and duplicate-therapy check (US-RX-002, G-09). It never blocks by itself and never gives clinical
 * advice. Matching is by normalized text only: recorded allergen vs drug name, and "same drug" vs the patient's
 * prescriptions whose course is still running (BR-RX-06, A25). There is no drug-class or interaction knowledge (G-12, BR-RX-08).
 */
export class AllergyCheckService {
  constructor(
    private readonly ctx: ModuleContext,
    private readonly externals: RxExternals,
    private readonly prescriptions: PrescriptionRepository,
  ) {}

  Check(actor: Actor, patientId: string, lines: readonly CheckLine[], excludePrescriptionId: string | null): WarningCheckResult {
    const summary = Dependency(this.ctx, 'patient', () => this.externals.GetAllergies(patientId, ViewerOf(actor)));
    const warnings: RxWarning[] = [];
    for (const [lineIndex, line] of lines.entries()) {
      for (const allergy of summary?.allergies ?? []) {
        if (AllergenMatchesDrug(allergy.allergen, line.drugName)) {
          warnings.push({
            type: 'allergy',
            lineIndex,
            drugName: line.drugName,
            matchedAllergen: allergy.allergen,
            reaction: allergy.reaction,
            severity: allergy.severity,
            message: `Recorded allergy "${allergy.allergen}" matches "${line.drugName}". Advisory only: the clinical decision is yours.`,
          });
        }
      }
    }
    warnings.push(...this.DuplicateWarnings(patientId, lines, excludePrescriptionId));
    return { warnings, allergyStatus: summary?.allergyStatus ?? 'unknown' };
  }

  private DuplicateWarnings(patientId: string, lines: readonly CheckLine[], excludeId: string | null): RxWarning[] {
    const warnings: RxWarning[] = [];
    const now = this.ctx.clock.Now().getTime();
    const active = this.prescriptions
      .ListIssuedLinesOfPatient(this.ctx.db, patientId, excludeId)
      .filter((row) => Date.parse(row.issuedAt) + row.durationDays * MS_PER_DAY > now);
    for (const [lineIndex, line] of lines.entries()) {
      const existing = active.find((row) => IsSameDrug(line, row));
      if (existing) {
        warnings.push({
          type: 'duplicate_therapy',
          lineIndex,
          drugName: line.drugName,
          existingPrescriptionId: existing.prescriptionId,
          message: `"${line.drugName}" is already on an active prescription for this patient. Advisory only.`,
        });
      }
      const earlier = lines.slice(0, lineIndex).some((other) => IsSameDrug(line, other));
      if (earlier) {
        warnings.push({
          type: 'duplicate_therapy',
          lineIndex,
          drugName: line.drugName,
          existingPrescriptionId: null,
          message: `"${line.drugName}" appears more than once in this prescription. Advisory only.`,
        });
      }
    }
    return warnings;
  }
}
