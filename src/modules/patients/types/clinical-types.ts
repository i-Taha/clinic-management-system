export type Severity = 'mild' | 'moderate' | 'severe' | 'unknown';
export type ClinicalStatus = 'active' | 'resolved';
export type ConsentType = 'privacy_notice' | 'treatment' | 'data_sharing';
export type ConsentMethod = 'in_person' | 'written' | 'electronic';

/** Stored in allergen_enc to record an explicit "No known allergies" statement (no schema column exists for it). */
export const NO_KNOWN_ALLERGIES_MARKER = 'NO_KNOWN_ALLERGIES';

export interface AllergyDto {
  id: string;
  patientId: string;
  allergen: string;
  reaction: string | null;
  severity: Severity;
  status: ClinicalStatus;
  isNoKnownAllergies: boolean;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AllergyStatusSummary = 'recorded' | 'none_known' | 'unknown';

export interface AllergyList {
  items: AllergyDto[];
  allergyStatus: AllergyStatusSummary;
}

export interface ConditionDto {
  id: string;
  patientId: string;
  condition: string;
  onsetYear: number | null;
  status: ClinicalStatus;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConsentDto {
  id: string;
  patientId: string;
  consentType: ConsentType;
  documentVersion: string;
  method: ConsentMethod;
  acknowledgedAt: string;
  recordedBy: string;
  revokedAt: string | null;
}

/** Public (cross-module) allergy view for safety checks (G-09: advisory data only). */
export interface AllergySummary {
  allergyStatus: AllergyStatusSummary;
  allergies: Array<{ id: string; allergen: string; reaction: string | null; severity: Severity }>;
}

export interface PrivacyNoticeInfo {
  version: string;
  text: string;
  configured: boolean;
}
