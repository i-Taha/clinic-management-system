import { ListDoctors } from '../../auth';
import { GetPatientDisplayName, IsPatientActive, PatientExists } from '../../patients';
import type { Actor, DoctorDirectoryPort, PatientDirectoryPort } from '../types/appointment-types';

/** PAT adapter: only the documented public interface of the patients module is used. */
export function CreatePatientDirectory(): PatientDirectoryPort {
  return {
    Exists: (patientId) => PatientExists(patientId),
    IsActive: (patientId) => IsPatientActive(patientId),
    DisplayName: (patientId, actor: Actor) =>
      GetPatientDisplayName(patientId, {
        userId: actor.userId,
        username: actor.username,
        roleId: actor.roleId,
        sourceIp: actor.sourceIp,
        permissions: actor.permissions,
      }),
  };
}

/** AUT adapter: active doctors only (staff profile id = doctor id). */
export function CreateDoctorDirectory(): DoctorDirectoryPort {
  return {
    Find: (doctorId) => {
      const doctor = ListDoctors().find((entry) => entry.id === doctorId);
      return doctor ? { id: doctor.id, name: doctor.name } : null;
    },
  };
}
