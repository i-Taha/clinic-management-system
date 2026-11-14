import { api } from '../../../shared/ui-kit';

/** Shapes returned by the AUT API (kept local so the UI never imports server code). */
export interface StaffInfo {
  id: string;
  isDoctor: boolean;
  specialty: string | null;
  licenseNumber: string | null;
  calendarColor: string | null;
}

export interface UserInfo {
  id: string;
  username: string;
  displayName: string;
  roleId: string;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  isLocked: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  staff: StaffInfo | null;
}

export interface RoleInfo {
  id: string;
  name: string;
  description: string;
  permissions: string[];
}

export interface BreakGlassInfo {
  id: string;
  userDisplayName: string;
  patientId: string;
  reason: string;
  startedAt: string;
  expiresAt: string;
  endedAt: string | null;
  active: boolean;
  reviewedAt: string | null;
  reviewOutcome: 'justified' | 'not_justified' | 'escalated' | null;
  reviewNote: string | null;
}

export interface UserFormValues {
  username: string;
  displayName: string;
  roleId: string;
  initialPassword: string;
  specialty: string;
  licenseNumber: string;
}

export const userApi = {
  list: (query: string) => api.Get<UserInfo[]>(`/users${query}`),
  get: (id: string) => api.Get<UserInfo>(`/users/${encodeURIComponent(id)}`),
  roles: () => api.Get<RoleInfo[]>('/roles'),
  create: (values: UserFormValues) =>
    api.Post<UserInfo>('/users', {
      username: values.username.trim(),
      displayName: values.displayName.trim(),
      roleId: values.roleId,
      initialPassword: values.initialPassword,
      ...(values.roleId === 'doctor' && values.specialty.trim()
        ? { specialty: values.specialty.trim() }
        : {}),
      ...(values.licenseNumber.trim() ? { licenseNumber: values.licenseNumber.trim() } : {}),
    }),
  update: (id: string, body: Record<string, unknown>) =>
    api.Patch<UserInfo>(`/users/${encodeURIComponent(id)}`, body),
  activate: (id: string) => api.Post<UserInfo>(`/users/${encodeURIComponent(id)}/activate`),
  deactivate: (id: string) => api.Post<UserInfo>(`/users/${encodeURIComponent(id)}/deactivate`),
  resetPassword: (id: string, newPassword?: string) =>
    api.Post<{ temporaryPassword?: string }>(
      `/users/${encodeURIComponent(id)}/reset-password`,
      newPassword ? { newPassword } : {},
    ),
};

export function FormatDate(value: string | null): string {
  return value ? new Date(value).toLocaleString() : 'Never';
}
