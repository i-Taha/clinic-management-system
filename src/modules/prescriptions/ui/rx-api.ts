import { useEffect, useState } from 'react';
import { ApiError, api } from '../../../shared/ui-kit';

export type PrescriptionStatus = 'draft' | 'issued' | 'partially_dispensed' | 'dispensed' | 'cancelled';
export type AbnormalFlag = 'normal' | 'low' | 'high' | 'critical' | 'unknown';

export interface LineDto {
  id: string;
  lineNo: number;
  itemId: string | null;
  drugName: string;
  strength: string | null;
  dose: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  dispensedQuantity: number;
  instructions: string | null;
}

export interface PrescriptionDto {
  id: string;
  visitId: string;
  patientId: string;
  status: PrescriptionStatus;
  issuedAt: string | null;
  notes: string | null;
  allergyOverrideReason: string | null;
  cancelReason: string | null;
  lines: LineDto[];
}

export interface PrescriptionSummary {
  id: string;
  visitId: string;
  patientId: string;
  status: PrescriptionStatus;
  issuedAt: string | null;
  createdAt: string;
  lineCount: number;
}

export interface LineInput {
  itemId?: string;
  drugName: string;
  dose: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  instructions?: string;
}

export interface RxWarning {
  type: 'allergy' | 'duplicate_therapy';
  lineIndex: number;
  drugName: string;
  message: string;
}

export interface CheckResult {
  warnings: RxWarning[];
  allergyStatus: 'recorded' | 'none_known' | 'unknown';
}

export interface DrugHit {
  itemId: string;
  sku: string;
  name: string;
  unit: string;
  availableQuantity: number;
}

export interface PrintableRx {
  clinic: { name: string; phone: string | null; address: string | null };
  prescriptionId: string;
  date: string;
  patientName: string | null;
  doctorName: string | null;
  lines: LineDto[];
  notice: string;
}

export interface LabResult {
  value: string;
  unit: string | null;
  referenceRange: string | null;
  abnormalFlag: AbnormalFlag;
  comment: string | null;
  enteredAt: string;
  history: Array<{ value: string; enteredAt: string }>;
}

export interface LabOrder {
  id: string;
  visitId: string;
  testName: string;
  priority: 'routine' | 'urgent';
  status: 'ordered' | 'resulted' | 'cancelled';
  notes: string | null;
  orderedAt: string;
  result: LabResult | null;
}

export interface ResultInput {
  result: string;
  unit?: string;
  referenceRange?: string;
  abnormalFlag: AbnormalFlag;
  comment?: string;
}

const query = (params: Record<string, string | undefined>): string => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : '';
};

export const ListPrescriptions = async (visitId?: string, status?: string): Promise<PrescriptionSummary[]> =>
  (await api.Get<PrescriptionSummary[]>(visitId ? `/visits/${visitId}/prescriptions` : `/prescriptions${query({ status })}`)).data;
export const GetPrescription = async (id: string): Promise<PrescriptionDto> => (await api.Get<PrescriptionDto>(`/prescriptions/${id}`)).data;
export const SearchDrugs = async (text: string): Promise<DrugHit[]> =>
  (await api.Get<DrugHit[]>(`/prescriptions/drugs${query({ q: text })}`)).data;
export const CheckWarnings = async (target: { visitId?: string; patientId?: string }, lines: LineInput[], excludeId?: string): Promise<CheckResult> =>
  (await api.Post<CheckResult>('/prescriptions/check', { ...target, lines, ...(excludeId ? { excludePrescriptionId: excludeId } : {}) })).data;
export const CreatePrescription = async (body: { visitId: string; lines: LineInput[]; notes?: string; overrideReason?: string }): Promise<PrescriptionDto> =>
  (await api.Post<PrescriptionDto>('/prescriptions', body)).data;
export const UpdatePrescription = async (id: string, body: { lines: LineInput[]; notes?: string; overrideReason?: string }): Promise<PrescriptionDto> =>
  (await api.Patch<PrescriptionDto>(`/prescriptions/${id}`, body)).data;
export const IssuePrescription = async (id: string, overrideReason?: string): Promise<PrescriptionDto> =>
  (await api.Post<PrescriptionDto>(`/prescriptions/${id}/issue`, overrideReason ? { overrideReason } : {})).data;
export const CancelPrescription = async (id: string, reason: string): Promise<PrescriptionDto> =>
  (await api.Post<PrescriptionDto>(`/prescriptions/${id}/cancel`, { reason })).data;
export const GetPrintable = async (id: string): Promise<PrintableRx> => (await api.Get<PrintableRx>(`/prescriptions/${id}/print`)).data;
export const ListLabTests = async (): Promise<string[]> => (await api.Get<string[]>('/lab-orders/tests')).data;
export const ListLabOrders = async (visitId?: string): Promise<LabOrder[]> => (await api.Get<LabOrder[]>(`/lab-orders${query({ visitId })}`)).data;
export const CreateLabOrder = async (body: { visitId: string; testName: string; priority: string; notes?: string }): Promise<LabOrder> =>
  (await api.Post<LabOrder>('/lab-orders', body)).data;
export const CancelLabOrder = async (id: string): Promise<LabOrder> => (await api.Post<LabOrder>(`/lab-orders/${id}/cancel`)).data;
export const SaveLabResult = async (id: string, body: ResultInput): Promise<LabResult> => (await api.Put<LabResult>(`/lab-orders/${id}/result`, body)).data;

let permissionsPromise: Promise<string[]> | null = null;

/** Permissions of the signed-in user (GET /auth/me). Only drives what is SHOWN; the server enforces access. */
export function usePermissions(): { ready: boolean; Has: (permission: string) => boolean } {
  const [permissions, setPermissions] = useState<string[] | null>(null);
  useEffect(() => {
    permissionsPromise ??= api
      .Get<{ permissions: string[] }>('/auth/me')
      .then((result) => result.data.permissions)
      .catch(() => {
        permissionsPromise = null;
        return [];
      });
    let cancelled = false;
    void permissionsPromise.then((value) => {
      if (!cancelled) setPermissions(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return { ready: permissions !== null, Has: (permission) => permissions?.includes(permission) === true };
}

export function ToMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

/** Server field errors flattened to one message per field. */
export function ToFieldMessages(cause: unknown): Record<string, string> {
  if (!(cause instanceof ApiError) || !cause.fieldErrors) return {};
  return Object.fromEntries(Object.entries(cause.fieldErrors).map(([key, list]) => [key, list.join(' ')]));
}
