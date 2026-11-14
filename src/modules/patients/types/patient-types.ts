export type Sex = 'F' | 'M' | 'X' | 'U';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type ViewMode = 'full' | 'masked';

/** A patient row with every PHI column decrypted. Never leaves the service layer unmasked-by-permission. */
export interface PatientRecord {
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  sex: Sex;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  bloodGroup: BloodGroup | null;
  notes: string | null;
  isActive: boolean;
  deactivatedAt: string | null;
  deactivationReason: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
}

/** Writable demographic fields (immutable id/mrn/audit columns excluded, BR-PAT-01). */
export type PatientFields = Omit<
  PatientRecord,
  | 'id'
  | 'mrn'
  | 'isActive'
  | 'deactivatedAt'
  | 'deactivationReason'
  | 'createdAt'
  | 'createdBy'
  | 'updatedAt'
  | 'updatedBy'
>;

export type PatientFieldName = keyof PatientFields;
export type PatientChanges = Partial<PatientFields>;

export interface EmergencyContactDto {
  name: string | null;
  phone: string | null;
}

/** API shape. Keys that the viewer may not see are ABSENT (never null/hidden by CSS, AC-PAT-008-3). */
export interface PatientDto {
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  sex: Sex;
  isActive: boolean;
  view: ViewMode;
  privacyNoticeAcknowledged: boolean;
  phone?: string | null;
  email?: string | null;
  birthDate?: string;
  age?: number;
  ageBand?: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  emergencyContact?: EmergencyContactDto;
  bloodGroup?: BloodGroup | null;
  notes?: string | null;
  deactivatedAt?: string | null;
  deactivationReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Who is calling. Built from the session in routes, or supplied by other modules through index.ts. */
export interface ViewerContext {
  userId: string | null;
  username?: string | null;
  roleId?: string | null;
  sourceIp?: string | null;
  permissions: readonly string[];
}

export type MatchReason = 'nameAndBirthDate' | 'phone';

export interface DuplicateMatch {
  patient: PatientDto;
  reasons: MatchReason[];
}

export interface HistoryEntryDto {
  id: string;
  patientId: string;
  changedAt: string;
  changedBy: string;
  fieldName: string;
  reason: string | null;
}

export interface ListQuery {
  q?: string;
  active: 'true' | 'false' | 'all';
  page: number;
  pageSize: number;
}

export interface PatientPage {
  items: PatientDto[];
  total: number;
  page: number;
  pageSize: number;
  shape: string;
  hasMore: boolean;
}
