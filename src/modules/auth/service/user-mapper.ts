import type {
  BreakGlassDto,
  BreakGlassRecord,
  DoctorDto,
  StaffProfileRecord,
  UserDto,
  UserRecord,
} from '../types/auth-types';

/** Maps a user row to the API DTO. The password hash and failure counters never leave the service layer. */
export function ToUserDto(user: UserRecord, nowIso: string): UserDto {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    roleId: user.roleId,
    role: user.roleName,
    isActive: user.isActive === 1,
    mustChangePassword: user.mustChangePassword === 1,
    isLocked: user.lockedUntil !== null && user.lockedUntil > nowIso,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    staff: user.staffId
      ? {
          id: user.staffId,
          isDoctor: user.isDoctor === 1,
          specialty: user.specialty,
          licenseNumber: user.licenseNumber,
          calendarColor: user.calendarColor,
        }
      : null,
  };
}

export function ToDoctorDto(profile: StaffProfileRecord): DoctorDto {
  return {
    id: profile.id,
    userId: profile.userId,
    name: profile.displayName,
    specialty: profile.specialty,
    color: profile.calendarColor,
  };
}

export function ToBreakGlassDto(
  record: BreakGlassRecord,
  windowMinutes: number,
  nowIso: string,
): BreakGlassDto {
  const expiresAt = new Date(Date.parse(record.startedAt) + windowMinutes * 60_000).toISOString();
  return {
    id: record.id,
    userId: record.userId,
    userDisplayName: record.userDisplayName,
    patientId: record.patientId,
    reason: record.reason,
    startedAt: record.startedAt,
    expiresAt,
    endedAt: record.endedAt,
    active: record.endedAt === null && expiresAt > nowIso,
    reviewedAt: record.reviewedAt,
    reviewOutcome: record.reviewOutcome,
    reviewNote: record.reviewNote,
  };
}
