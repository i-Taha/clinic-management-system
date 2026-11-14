import { useEffect, useState } from 'react';
import { api } from '../../../shared/ui-kit';
import type {
  AllergyDto,
  ConditionDto,
  ConsentDto,
  PrivacyNoticeInfo,
  AllergyStatusSummary,
} from '../types/clinical-types';
import type { DuplicateMatch, HistoryEntryDto, PatientDto } from '../types/patient-types';

export type {
  AllergyDto,
  ConditionDto,
  ConsentDto,
  PrivacyNoticeInfo,
  DuplicateMatch,
  HistoryEntryDto,
  PatientDto,
};

export interface PatientPageResult {
  items: PatientDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AllergyListResult {
  items: AllergyDto[];
  allergyStatus: AllergyStatusSummary;
}

export async function ListPatients(query: string, active: string, page: number): Promise<PatientPageResult> {
  const params = new URLSearchParams({ active, page: String(page), pageSize: '25' });
  if (query.trim() !== '') params.set('q', query.trim());
  const result = await api.Get<PatientDto[]>(`/patients?${params.toString()}`);
  return {
    items: result.data,
    total: result.meta.total ?? result.data.length,
    page: result.meta.page ?? page,
    pageSize: result.meta.pageSize ?? 25,
  };
}

export async function LoadPatient(id: string): Promise<PatientDto> {
  return (await api.Get<PatientDto>(`/patients/${id}`)).data;
}

export async function LoadAllergies(id: string): Promise<AllergyListResult> {
  const result = await api.Get<AllergyDto[]>(`/patients/${id}/allergies`);
  const status = (result.meta as { allergyStatus?: AllergyStatusSummary }).allergyStatus ?? 'unknown';
  return { items: result.data, allergyStatus: status };
}

export async function LoadConditions(id: string): Promise<ConditionDto[]> {
  return (await api.Get<ConditionDto[]>(`/patients/${id}/conditions`)).data;
}

export async function LoadConsents(id: string): Promise<ConsentDto[]> {
  return (await api.Get<ConsentDto[]>(`/patients/${id}/consents`)).data;
}

export async function LoadHistory(id: string): Promise<HistoryEntryDto[]> {
  return (await api.Get<HistoryEntryDto[]>(`/patients/${id}/history`)).data;
}

export async function LoadPrivacyNotice(): Promise<PrivacyNoticeInfo> {
  return (await api.Get<PrivacyNoticeInfo>('/patients/privacy-notice')).data;
}

interface CurrentUser {
  permissions: string[];
}

let permissionsPromise: Promise<string[]> | null = null;

/** Permissions of the signed-in user (GET /auth/me). Only drives what is SHOWN; the server enforces access. */
export function usePermissions(): { ready: boolean; Has: (permission: string) => boolean } {
  const [permissions, setPermissions] = useState<string[] | null>(null);
  useEffect(() => {
    permissionsPromise ??= api
      .Get<CurrentUser>('/auth/me')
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
