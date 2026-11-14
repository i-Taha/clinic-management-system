import type { AllergySummary } from '../../patients';

/** The caller, built from the session in routes (or supplied by another module through the public interface). */
export interface Actor {
  userId: string;
  username: string;
  roleId: string;
  sourceIp: string | null;
  permissions: readonly string[];
}

export type VisitStatus = 'open' | 'completed';
export type NoteStatus = 'draft' | 'signed';
export type NoteType = 'soap' | 'free';

export interface VisitRow {
  id: string;
  appointmentId: string | null;
  patientId: string;
  doctorId: string;
  status: VisitStatus;
  startedAt: string;
  endedAt: string | null;
  chiefComplaintEnc: string | null;
  historyEnc: string | null;
  examinationEnc: string | null;
  planEnc: string | null;
  followUpDate: string | null;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

/** Clinical text of a visit (decrypted). */
export interface VisitContent {
  chiefComplaint: string | null;
  history: string | null;
  examination: string | null;
  plan: string | null;
  followUpDate: string | null;
}

export interface VisitDto extends VisitContent {
  id: string;
  appointmentId: string | null;
  patientId: string;
  doctorId: string;
  doctorName: string | null;
  status: VisitStatus;
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VitalsRow {
  id: string;
  visitId: string;
  recordedAt: string;
  recordedBy: string;
  systolicMmhg: number | null;
  diastolicMmhg: number | null;
  heartRateBpm: number | null;
  temperatureCx10: number | null;
  respiratoryRate: number | null;
  spo2Pct: number | null;
  weightG: number | null;
  heightMm: number | null;
}

export type VitalsInput = Omit<VitalsRow, 'id' | 'visitId' | 'recordedAt' | 'recordedBy'>;
export type VitalName = keyof VitalsInput;

export interface VitalLimit {
  min: number;
  max: number;
  unit: string;
  label: string;
}

/** Effective plausibility limits. PLACEHOLDERS (CQ-020 open): data-quality checks only, not clinical guidance. */
export type VitalLimits = Record<VitalName, VitalLimit>;

export interface Icd10Entry {
  code: string;
  description: string;
  source: string;
}

export interface DiagnosisRow {
  id: string;
  visitId: string;
  icd10Code: string;
  isPrimary: boolean;
  commentEnc: string | null;
  createdBy: string;
  createdAt: string;
}

export interface DiagnosisDto {
  id: string;
  visitId: string;
  icd10Code: string;
  description: string;
  source: string;
  isPrimary: boolean;
  comment: string | null;
  createdAt: string;
}

export interface NoteRow {
  id: string;
  visitId: string;
  noteType: NoteType;
  bodyEnc: string;
  status: NoteStatus;
  contentMac: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  signedBy: string | null;
  signedAt: string | null;
}

export interface NoteDto {
  id: string;
  visitId: string;
  noteType: NoteType;
  body: string;
  status: NoteStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  signedBy: string | null;
  signedAt: string | null;
  /** Signed notes only: false when the stored MAC no longer matches the body (tamper evidence, G-08). */
  integrityOk: boolean | null;
  addendumCount: number;
}

export interface AddendumDto {
  id: string;
  noteId: string;
  body: string;
  reason: string;
  createdBy: string;
  authorName: string | null;
  createdAt: string;
}

export interface PatientBanner {
  displayName: string | null;
  allergies: AllergySummary | null;
  /** True when PAT could not be reached (degraded mode, G-26). */
  unavailable: boolean;
}

export interface VisitDetail {
  visit: VisitDto;
  patient: PatientBanner;
  vitals: VitalsRow[];
  vitalsLimits: VitalLimits;
  /** Always true: the numeric limits are configurable placeholders awaiting clinical approval (CQ-020). */
  vitalsLimitsProvisional: true;
  diagnoses: DiagnosisDto[];
  notes: NoteDto[];
}

export interface VisitListItem {
  id: string;
  patientId: string;
  patientName: string | null;
  doctorId: string;
  doctorName: string | null;
  appointmentId: string | null;
  status: VisitStatus;
  startedAt: string;
  endedAt: string | null;
  primaryDiagnosisCode: string | null;
  diagnosisCount: number;
}

/** What BIL needs (IDs and counts only, no clinical text). */
export interface VisitBillingSummary {
  visitId: string;
  patientId: string;
  doctorId: string;
  appointmentId: string | null;
  status: VisitStatus;
  startedAt: string;
  endedAt: string | null;
  diagnosisCount: number;
}
