import type { AllergySummary } from '../../patients';

/** The caller as the PAT public interface expects it (permissions drive masking and audit). */
export interface ViewerInfo {
  userId: string;
  username: string;
  roleId: string;
  sourceIp: string | null;
  permissions: readonly string[];
}

export interface DrugInfo {
  itemId: string;
  name: string;
  isActive: boolean;
  /** Controlled substances are unsupported (BR-RX-03, G-33); false when INV does not expose the flag. */
  isControlled: boolean;
}

export interface CatalogueHit {
  itemId: string;
  sku: string;
  name: string;
  unit: string;
  availableQuantity: number;
}

/**
 * Everything RX needs from other modules, behind one interface so tests use fakes and the real adapters
 * (default-externals.ts) go only through the other modules' public `index.ts` files.
 */
export interface RxExternals {
  /** VIS.IsVisitOpen. False for unknown or completed visits. */
  IsVisitOpen(visitId: string): boolean;
  /** Patient of a visit (VIS.GetVisitSummaryForBilling: IDs only, no clinical text); null when the visit does not exist. */
  GetVisitPatientId(visitId: string): string | null;
  /** PAT.GetAllergies; null when the patient does not exist. */
  GetAllergies(patientId: string, viewer: ViewerInfo): AllergySummary | null;
  /** INV.SearchCatalogue (active items only). */
  SearchCatalogue(query: string, limit: number): CatalogueHit[];
  /** INV.GetItem; null when unknown. */
  FindDrug(itemId: string): DrugInfo | null;
  /** AUT staff profile id of a doctor user, null when the user is not a doctor. */
  FindDoctorStaffId(userId: string): string | null;
  GetDoctorName(staffId: string): string | null;
  /** PAT.GetPatientDisplayName (masked by the viewer's permissions). */
  GetPatientDisplayName(patientId: string, viewer: ViewerInfo): string | null;
}
