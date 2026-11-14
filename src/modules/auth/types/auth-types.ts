import type { AppConfig } from '../../../shared/config';
import type { AuditPort, ClockPort, IdPort, SettingsReaderPort } from '../../../shared/contracts';
import type { PasswordHasher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import type { ClinicEventMap, ClinicEventName } from '../../../shared/events';
import type { Logger } from '../../../shared/logger';

export type RevokeReason =
  'logout' | 'idle_timeout' | 'expired' | 'password_change' | 'admin_revoke' | 'deactivated';

export type ReviewOutcome = 'justified' | 'not_justified' | 'escalated';

/** User row joined with its role name and staff profile (flat shape returned by UserRepository). */
export interface UserRecord {
  id: string;
  username: string;
  displayName: string;
  roleId: string;
  roleName: string;
  passwordHash: string;
  mustChangePassword: number;
  isActive: number;
  failedAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  passwordChangedAt: string;
  createdAt: string;
  updatedAt: string;
  staffId: string | null;
  isDoctor: number | null;
  specialty: string | null;
  licenseNumber: string | null;
  calendarColor: string | null;
}

export interface StaffProfileRecord {
  id: string;
  userId: string;
  displayName: string;
  isDoctor: number;
  specialty: string | null;
  licenseNumber: string | null;
  calendarColor: string | null;
}

export interface SessionRecord {
  id: string;
  userId: string;
  csrfTokenHash: string;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface BreakGlassRecord {
  id: string;
  userId: string;
  userDisplayName: string;
  patientId: string;
  reason: string;
  startedAt: string;
  endedAt: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewOutcome: ReviewOutcome | null;
  reviewNote: string | null;
}

export interface StaffDto {
  id: string;
  isDoctor: boolean;
  specialty: string | null;
  licenseNumber: string | null;
  calendarColor: string | null;
}

export interface UserDto {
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
  staff: StaffDto | null;
}

export interface DoctorDto {
  id: string;
  userId: string;
  name: string;
  specialty: string | null;
  color: string | null;
}

export interface BreakGlassDto {
  id: string;
  userId: string;
  userDisplayName: string;
  patientId: string;
  reason: string;
  startedAt: string;
  expiresAt: string;
  endedAt: string | null;
  active: boolean;
  reviewedAt: string | null;
  reviewOutcome: ReviewOutcome | null;
  reviewNote: string | null;
}

/** What the UI shell expects from POST /auth/login and GET /auth/me. */
export interface SessionUserDto {
  id: string;
  username: string;
  displayName: string;
  role: string;
  roleId: string;
  permissions: string[];
  mustChangePassword: boolean;
  idleTimeoutSeconds: number;
  breakGlass: { breakGlassId: string; patientId: string; expiresAt: string } | null;
  /** F-16: shown to users who manage accounts while demo accounts still use default passwords. */
  securityNotice: string | null;
}

export interface RequestMeta {
  sourceIp: string | null;
  userAgent: string | null;
}

/** Shared dependencies of the AUT services (built once from the ModuleContext). */
export interface AuthDeps {
  config: AppConfig;
  db: Db;
  logger: Logger;
  clock: ClockPort;
  ids: IdPort;
  audit: AuditPort;
  settings: SettingsReaderPort;
  hasher: PasswordHasher;
  WithTransaction<T>(work: (db: Db) => T): T;
  Publish<K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]): void;
}
