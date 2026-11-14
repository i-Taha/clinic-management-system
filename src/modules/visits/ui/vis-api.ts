import { api } from '../../../shared/ui-kit';

export interface Visit {
  id: string;
  appointmentId: string | null;
  patientId: string;
  doctorId: string;
  doctorName: string | null;
  status: 'open' | 'completed';
  startedAt: string;
  endedAt: string | null;
  chiefComplaint: string | null;
  history: string | null;
  examination: string | null;
  plan: string | null;
  followUpDate: string | null;
  updatedAt: string;
}

export interface Allergy {
  id: string;
  allergen: string;
  reaction: string | null;
  severity: string;
}

export interface PatientBanner {
  displayName: string | null;
  allergies: { allergyStatus: 'recorded' | 'none_known' | 'unknown'; allergies: Allergy[] } | null;
  unavailable: boolean;
}

export type VitalName =
  | 'systolicMmhg'
  | 'diastolicMmhg'
  | 'heartRateBpm'
  | 'temperatureCx10'
  | 'respiratoryRate'
  | 'spo2Pct'
  | 'weightG'
  | 'heightMm';

export type VitalsRecord = { id: string; recordedAt: string } & Record<VitalName, number | null>;
export type VitalLimits = Record<VitalName, { min: number; max: number; unit: string; label: string }>;

export interface Diagnosis {
  id: string;
  icd10Code: string;
  description: string;
  source: string;
  isPrimary: boolean;
  comment: string | null;
}

export interface Note {
  id: string;
  noteType: 'soap' | 'free';
  body: string;
  status: 'draft' | 'signed';
  createdBy: string;
  createdAt: string;
  signedAt: string | null;
  integrityOk: boolean | null;
  addendumCount: number;
}

export interface Addendum {
  id: string;
  body: string;
  reason: string;
  authorName: string | null;
  createdAt: string;
}

export interface VisitDetail {
  visit: Visit;
  patient: PatientBanner;
  vitals: VitalsRecord[];
  vitalsLimits: VitalLimits;
  vitalsLimitsProvisional: true;
  diagnoses: Diagnosis[];
  notes: Note[];
}

export interface VisitListItem {
  id: string;
  patientId: string;
  patientName: string | null;
  doctorName: string | null;
  status: 'open' | 'completed';
  startedAt: string;
  primaryDiagnosisCode: string | null;
  diagnosisCount: number;
}

export interface Icd10Entry {
  code: string;
  description: string;
  source: string;
}

export interface DoctorOption {
  id: string;
  name: string;
}

export const GetVisit = async (id: string) => (await api.Get<VisitDetail>(`/visits/${id}`)).data;
export const ListOpenVisits = async () => (await api.Get<VisitListItem[]>('/visits?status=open&pageSize=50')).data;
export const ListPatientVisits = async (patientId: string) => (await api.Get<VisitListItem[]>(`/patients/${patientId}/visits`)).data;
export const StartVisit = async (body: { appointmentId: string } | { patientId: string; doctorId: string }) =>
  (await api.Post<Visit>('/visits', body)).data;
export const UpdateVisit = async (id: string, body: Partial<Pick<Visit, 'chiefComplaint' | 'history' | 'examination' | 'plan' | 'followUpDate'>>) =>
  (await api.Patch<Visit>(`/visits/${id}`, body)).data;
export const CompleteVisit = async (id: string) => (await api.Post<Visit>(`/visits/${id}/complete`)).data;
export const RecordVitals = async (id: string, body: Partial<Record<VitalName, number>>) =>
  (await api.Post<VitalsRecord>(`/visits/${id}/vitals`, body)).data;
export const SearchIcd10 = async (query: string) => (await api.Get<Icd10Entry[]>(`/icd10?q=${encodeURIComponent(query)}`)).data;
export const AddDiagnosis = async (id: string, body: { icd10Code: string; isPrimary: boolean; comment?: string }) =>
  (await api.Post<Diagnosis>(`/visits/${id}/diagnoses`, body)).data;
export const SetPrimaryDiagnosis = async (id: string, diagnosisId: string) =>
  (await api.Post<Diagnosis>(`/visits/${id}/diagnoses/${diagnosisId}/primary`)).data;
export const RemoveDiagnosis = async (id: string, diagnosisId: string) => api.Delete<object>(`/visits/${id}/diagnoses/${diagnosisId}`);
export const CreateNote = async (id: string, body: string) => (await api.Post<Note>(`/visits/${id}/notes`, { noteType: 'soap', body })).data;
export const SaveNote = async (noteId: string, body: string) => (await api.Patch<Note>(`/notes/${noteId}`, { body })).data;
export const SignNote = async (noteId: string) => (await api.Post<Note>(`/notes/${noteId}/sign`)).data;
export const ListAddenda = async (noteId: string) => (await api.Get<Addendum[]>(`/notes/${noteId}/addenda`)).data;
export const AddAddendum = async (noteId: string, body: { body: string; reason: string }) =>
  (await api.Post<Addendum>(`/notes/${noteId}/addenda`, body)).data;
export interface CurrentUser {
  id: string;
  permissions: string[];
}
export const GetMe = async () => (await api.Get<CurrentUser>('/auth/me')).data;
export const ListDoctors = async () => (await api.Get<DoctorOption[]>('/doctors')).data;
