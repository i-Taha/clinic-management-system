import * as appointmentsModule from '../../appointments';
import * as authModule from '../../auth';
import * as patientsModule from '../../patients';
import type { ExternalPorts } from '../types/external-ports';
import type { Actor } from '../types/visit-types';

function ViewerOf(actor: Actor) {
  return {
    userId: actor.userId,
    username: actor.username,
    roleId: actor.roleId,
    sourceIp: actor.sourceIp,
    permissions: actor.permissions,
  };
}

/** Production wiring: other modules are reached only through their index.ts files. */
export function CreateExternalAdapters(): ExternalPorts {
  return {
    patients: {
      Exists: (patientId) => patientsModule.PatientExists(patientId),
      IsActive: (patientId) => patientsModule.IsPatientActive(patientId),
      GetAllergies: (patientId, actor) => patientsModule.GetAllergies(patientId, ViewerOf(actor)),
      GetDisplayName: (patientId, actor) => patientsModule.GetPatientDisplayName(patientId, ViewerOf(actor)),
    },
    appointments: { GetAppointment: (id) => appointmentsModule.GetAppointment(id) },
    staff: {
      GetStaffProfile: (staffId) => {
        const profile = authModule.GetStaffProfile(staffId);
        return profile
          ? { id: profile.id, userId: profile.userId, displayName: profile.displayName, isDoctor: profile.isDoctor === 1 }
          : null;
      },
      FindDoctorName: (userId) => authModule.ListDoctors().find((doctor) => doctor.userId === userId)?.name ?? null,
    },
  };
}
