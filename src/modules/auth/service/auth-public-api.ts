import type { SessionContext } from '../../../shared/contracts';
import type { DoctorDto, StaffProfileRecord } from '../types/auth-types';
import type { AuthServices } from './auth-services';
import { ToDoctorDto } from './user-mapper';

/** Answers "may this user act on this patient through break-glass right now?" for clinical modules. */
export interface BreakGlassChecker {
  HasActiveGrant(userId: string, patientId: string): boolean;
}

/** Public interface of AUT (component-design M1). Other modules reach it only through `index.ts`. */
export interface AuthPublicApi {
  GetCurrentUser(sessionToken: string): SessionContext | null;
  ListDoctors(): DoctorDto[];
  GetStaffProfile(staffId: string): StaffProfileRecord | null;
  HasPermission(userId: string, permission: string): boolean;
  RegisterBreakGlassChecker(): BreakGlassChecker;
}

export function CreateAuthPublicApi(services: AuthServices): AuthPublicApi {
  return {
    GetCurrentUser(sessionToken) {
      const resolution = services.sessions.ResolveSession(sessionToken, null);
      return resolution.kind === 'valid' ? resolution.session : null;
    },
    ListDoctors: () => services.staff.ListDoctors().map(ToDoctorDto),
    GetStaffProfile: (staffId) => services.staff.FindById(staffId) ?? null,
    HasPermission(userId, permission) {
      const user = services.userRepository.FindById(userId);
      return (
        user !== undefined &&
        user.isActive === 1 &&
        services.permissions.HasPermission(user.roleId, permission)
      );
    },
    RegisterBreakGlassChecker: () => ({
      HasActiveGrant: (userId, patientId) => services.breakGlass.HasActiveGrant(userId, patientId),
    }),
  };
}
