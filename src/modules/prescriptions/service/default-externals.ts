import { GetStaffProfile, ListDoctors } from '../../auth';
import { GetItem, SearchCatalogue } from '../../inventory';
import { GetAllergies, GetPatientDisplayName } from '../../patients';
import { GetVisitSummaryForBilling, IsVisitOpen } from '../../visits';
import type { DrugInfo, RxExternals } from './external-ports';

/** Reads the optional `isControlled` flag if INV ever exposes it (the INV schema forbids controlled items today). */
function ToDrugInfo(item: NonNullable<ReturnType<typeof GetItem>>): DrugInfo {
  const flag = (item as { isControlled?: unknown }).isControlled;
  return { itemId: item.id, name: item.name, isActive: item.isActive, isControlled: flag === true };
}

/** Real adapters: other modules are reached ONLY through their public index.ts (constitution 4.1). */
export function CreateDefaultExternals(): RxExternals {
  return {
    IsVisitOpen: (visitId) => IsVisitOpen(visitId),
    GetVisitPatientId: (visitId) => GetVisitSummaryForBilling(visitId)?.patientId ?? null,
    GetAllergies: (patientId, viewer) => GetAllergies(patientId, viewer),
    SearchCatalogue: (query, limit) =>
      SearchCatalogue(query, limit).map(({ itemId, sku, name, unit, availableQuantity }) => ({
        itemId,
        sku,
        name,
        unit,
        availableQuantity,
      })),
    FindDrug: (itemId) => {
      const item = GetItem(itemId);
      return item ? ToDrugInfo(item) : null;
    },
    FindDoctorStaffId: (userId) => ListDoctors().find((doctor) => doctor.userId === userId)?.id ?? null,
    GetDoctorName: (staffId) => GetStaffProfile(staffId)?.displayName ?? null,
    GetPatientDisplayName: (patientId, viewer) => GetPatientDisplayName(patientId, viewer),
  };
}
