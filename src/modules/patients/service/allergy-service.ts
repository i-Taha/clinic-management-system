import { NormalizeForIndex } from '../../../shared/crypto';
import { AppError } from '../../../shared/http';
import type { Db } from '../../../shared/db';
import {
  NO_KNOWN_ALLERGIES_MARKER,
  type AllergyDto,
  type AllergyList,
  type AllergyStatusSummary,
  type AllergySummary,
} from '../types/clinical-types';
import type { ViewerContext } from '../types/patient-types';
import type { AddAllergyInput, UpdateAllergyInput } from '../validation/clinical-schemas';
import { RecordAudit, RequireUserId, type PatientDeps } from './service-deps';

const ENTITY = 'patient_allergy';

/** Allergy list classification: a real active allergy wins, then an explicit NKA statement, else unknown. */
export function SummarizeAllergyStatus(items: AllergyDto[]): AllergyStatusSummary {
  const active = items.filter((item) => item.status === 'active');
  if (active.some((item) => !item.isNoKnownAllergies)) return 'recorded';
  return active.some((item) => item.isNoKnownAllergies) ? 'none_known' : 'unknown';
}

/**
 * Allergies (US-PAT-005). Free-text substance + reaction as typed by the clinician; no coded drug data is invented
 * (G-12). Removing is a soft change (status resolved) so history is kept (AC-PAT-005-4).
 */
export class AllergyService {
  constructor(private readonly deps: PatientDeps) {}

  ListAllergies(patientId: string, viewer: ViewerContext): AllergyList {
    return this.deps.ctx.WithTransaction((db) => {
      this.AssertPatient(db, patientId);
      const items = this.deps.allergies.ListForPatient(db, patientId);
      RecordAudit(this.deps, db, viewer, {
        action: 'allergy.read',
        entityType: ENTITY,
        entityId: patientId,
        summary: `entries=${items.length}`,
      });
      return { items, allergyStatus: SummarizeAllergyStatus(items) };
    });
  }

  /** Public-interface read (active entries only). Returns null when the patient does not exist. */
  GetActiveAllergies(patientId: string, viewer: ViewerContext | null): AllergySummary | null {
    const { ctx, patients, allergies } = this.deps;
    if (!patients.FindExistence(ctx.db, patientId).exists) return null;
    return ctx.WithTransaction((db) => {
      const items = allergies.ListForPatient(db, patientId, 'active');
      RecordAudit(this.deps, db, viewer ?? { userId: null, permissions: [] }, {
        action: 'allergy.read',
        entityType: ENTITY,
        entityId: patientId,
        summary: `entries=${items.length};via=interface`,
      });
      return {
        allergyStatus: SummarizeAllergyStatus(items),
        allergies: items
          .filter((item) => !item.isNoKnownAllergies)
          .map(({ id, allergen, reaction, severity }) => ({ id, allergen, reaction, severity })),
      };
    });
  }

  AddAllergy(patientId: string, input: AddAllergyInput, viewer: ViewerContext): AllergyDto {
    const actorId = RequireUserId(viewer);
    const { ctx, allergies } = this.deps;
    return ctx.WithTransaction((db) => {
      this.AssertPatient(db, patientId);
      const existing = allergies.ListForPatient(db, patientId, 'active');
      const id = ctx.ids.NewId();
      const now = ctx.clock.NowIso();
      if (input.noKnownAllergies) {
        this.AssertCanMarkNoKnown(existing);
        allergies.Insert(db, {
          id,
          patientId,
          allergen: NO_KNOWN_ALLERGIES_MARKER,
          reaction: null,
          severity: 'unknown',
          recordedBy: actorId,
          now,
        });
      } else {
        const allergen = input.allergen as string;
        this.AssertNotDuplicate(existing, allergen);
        for (const marker of existing.filter((item) => item.isNoKnownAllergies)) {
          allergies.Update(db, { id: marker.id, status: 'resolved', now });
        }
        allergies.Insert(db, {
          id,
          patientId,
          allergen,
          reaction: input.reaction ?? null,
          severity: input.severity,
          recordedBy: actorId,
          now,
        });
      }
      RecordAudit(this.deps, db, viewer, {
        action: 'allergy.create',
        entityType: ENTITY,
        entityId: id,
        summary: `patientId=${patientId};severity=${input.severity};noKnownAllergies=${input.noKnownAllergies === true}`,
      });
      return allergies.FindById(db, patientId, id) as AllergyDto;
    });
  }

  UpdateAllergy(
    patientId: string,
    allergyId: string,
    input: UpdateAllergyInput,
    viewer: ViewerContext,
  ): AllergyDto {
    RequireUserId(viewer);
    const { ctx, allergies } = this.deps;
    return ctx.WithTransaction((db) => {
      const current = allergies.FindById(db, patientId, allergyId);
      if (!current) throw AppError.NotFound('Allergy not found');
      if (input.status === 'active' && current.status === 'resolved') {
        const others = allergies.ListForPatient(db, patientId, 'active');
        if (current.isNoKnownAllergies) this.AssertCanMarkNoKnown(others);
        else this.AssertNotDuplicate(others, current.allergen);
      }
      allergies.Update(db, {
        id: allergyId,
        status: input.status,
        reaction: input.reaction,
        severity: input.severity,
        now: ctx.clock.NowIso(),
      });
      const fields = Object.keys(input).join(',');
      RecordAudit(this.deps, db, viewer, {
        action: 'allergy.update',
        entityType: ENTITY,
        entityId: allergyId,
        summary: `patientId=${patientId};fields=${fields};status=${input.status ?? current.status}`,
      });
      return allergies.FindById(db, patientId, allergyId) as AllergyDto;
    });
  }

  private AssertPatient(db: Db, patientId: string): void {
    if (!this.deps.patients.FindExistence(db, patientId).exists) throw AppError.NotFound('Patient not found');
  }

  private AssertNotDuplicate(active: AllergyDto[], allergen: string): void {
    const key = NormalizeForIndex(allergen);
    if (active.some((item) => !item.isNoKnownAllergies && NormalizeForIndex(item.allergen) === key)) {
      throw AppError.Conflict('DUPLICATE_ALLERGY', 'This allergy is already recorded');
    }
  }

  private AssertCanMarkNoKnown(active: AllergyDto[]): void {
    if (active.some((item) => !item.isNoKnownAllergies)) {
      throw AppError.Conflict(
        'CONFLICT',
        'Resolve the recorded allergies before marking "No known allergies"',
      );
    }
    if (active.some((item) => item.isNoKnownAllergies)) {
      throw AppError.Conflict('DUPLICATE_ALLERGY', '"No known allergies" is already recorded');
    }
  }
}
