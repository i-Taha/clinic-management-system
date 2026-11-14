import { useEffect, useState } from 'react';
import { api } from '../../../shared/ui-kit';
import type {
  AppointmentDto,
  ScheduleRuleDto,
  SlotDto,
  AppointmentStatus,
} from '../types/appointment-types';
import type { TimeOffDto } from '../service/schedule-service';

export type { AppointmentDto, ScheduleRuleDto, SlotDto, TimeOffDto, AppointmentStatus };

export interface DoctorOption {
  id: string;
  name: string;
  specialty: string | null;
  color: string | null;
}

/** Subset of the PAT list DTO the patient picker needs (GET /patients, masked per the viewer's permissions). */
export interface PatientHit {
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  birthDate?: string | null;
}

export interface BookPayload {
  patientId: string;
  doctorId: string;
  startAt: string;
  reason?: string;
}

export async function LoadDoctors(): Promise<DoctorOption[]> {
  return (await api.Get<DoctorOption[]>('/doctors')).data;
}

export interface AppointmentPage {
  rows: AppointmentDto[];
  total: number;
  hasMore: boolean;
}

const UI_PAGE_SIZE = 200;
/** Safety bound for screens that show a whole day or week: at most 5 pages (1000 rows) are fetched. */
const UI_MAX_PAGES = 5;

/** Fetches one server page (`page` is 1-based). */
export async function LoadAppointmentPage(query: Record<string, string>, page = 1): Promise<AppointmentPage> {
  const params = new URLSearchParams({ ...query, page: String(page), pageSize: String(UI_PAGE_SIZE) });
  const result = await api.Get<AppointmentDto[]>(`/appointments?${params.toString()}`);
  const total = result.meta.total ?? result.data.length;
  return { rows: result.data, total, hasMore: result.meta.hasMore === true };
}

/** All rows of a day or week view, following `hasMore`; `hasMore` stays true only when the safety bound was hit. */
export async function LoadAppointments(query: Record<string, string>): Promise<AppointmentPage> {
  let combined = await LoadAppointmentPage(query, 1);
  for (let page = 2; combined.hasMore && page <= UI_MAX_PAGES; page += 1) {
    const next = await LoadAppointmentPage(query, page);
    combined = { rows: [...combined.rows, ...next.rows], total: next.total, hasMore: next.hasMore };
  }
  return combined;
}

export async function LoadSlots(doctorId: string, date: string): Promise<SlotDto[]> {
  return (await api.Get<SlotDto[]>(`/doctors/${doctorId}/slots?date=${date}`)).data;
}

export async function BookAppointment(payload: BookPayload): Promise<AppointmentDto> {
  return (await api.Post<AppointmentDto>('/appointments', payload)).data;
}

export async function RescheduleAppointment(id: string, startAt: string, doctorId?: string): Promise<AppointmentDto> {
  return (await api.Post<AppointmentDto>(`/appointments/${id}/reschedule`, { startAt, doctorId })).data;
}

export async function CancelAppointment(id: string, reason: string): Promise<AppointmentDto> {
  return (await api.Post<AppointmentDto>(`/appointments/${id}/cancel`, { reason })).data;
}

export async function CheckInAppointment(id: string): Promise<AppointmentDto> {
  return (await api.Post<AppointmentDto>(`/appointments/${id}/check-in`)).data;
}

export async function MarkNoShow(id: string): Promise<AppointmentDto> {
  return (await api.Post<AppointmentDto>(`/appointments/${id}/no-show`)).data;
}

export async function RegisterWalkIn(patientId: string, doctorId: string, reason?: string): Promise<AppointmentDto> {
  return (await api.Post<AppointmentDto>('/walk-ins', { patientId, doctorId, reason })).data;
}

export async function LoadQueue(date: string, doctorId: string): Promise<AppointmentDto[]> {
  const params = new URLSearchParams({ date });
  if (doctorId) params.set('doctorId', doctorId);
  return (await api.Get<AppointmentDto[]>(`/queue?${params.toString()}`)).data;
}

export async function SearchPatients(text: string): Promise<PatientHit[]> {
  const params = new URLSearchParams({ q: text.trim(), active: 'true', pageSize: '8' });
  return (await api.Get<PatientHit[]>(`/patients?${params.toString()}`)).data;
}

export async function LoadSchedule(doctorId: string): Promise<ScheduleRuleDto[]> {
  return (await api.Get<ScheduleRuleDto[]>(`/doctors/${doctorId}/schedule`)).data;
}

export async function SaveSchedule(doctorId: string, rules: Array<Omit<ScheduleRuleDto, 'id'>>): Promise<ScheduleRuleDto[]> {
  return (await api.Put<ScheduleRuleDto[]>(`/doctors/${doctorId}/schedule`, { rules })).data;
}

export async function LoadTimeOff(doctorId: string): Promise<TimeOffDto[]> {
  return (await api.Get<TimeOffDto[]>(`/doctors/${doctorId}/time-off`)).data;
}

export async function AddTimeOff(doctorId: string, startsAt: string, endsAt: string, reason: string): Promise<TimeOffDto> {
  return (await api.Post<TimeOffDto>(`/doctors/${doctorId}/time-off`, { startsAt, endsAt, reason })).data;
}

export async function RemoveTimeOff(doctorId: string, timeOffId: string): Promise<void> {
  await api.Delete(`/doctors/${doctorId}/time-off/${timeOffId}`);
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
