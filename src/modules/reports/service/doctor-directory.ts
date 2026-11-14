import type { ReportQueryGateway } from '../repository/report-query-gateway';
import { doctorNameRows, QUERY, type DoctorNameRows } from '../types/query-contract';

/** Maps doctors between user ids (sessions) and staff-profile ids (what APT/VIS/RX store), via AUT's query. */
export class DoctorDirectory {
  constructor(private readonly gateway: ReportQueryGateway) {}

  List(): DoctorNameRows | null {
    return this.gateway.Run(QUERY.staffDoctorNames, doctorNameRows);
  }

  /** Staff-profile id of the signed-in doctor, or null when unknown / AUT query missing. */
  DoctorIdForUser(userId: string): string | null {
    return this.List()?.find((doctor) => doctor.userId === userId)?.doctorId ?? null;
  }

  NameFor(doctorId: string): string | null {
    return this.List()?.find((doctor) => doctor.doctorId === doctorId)?.displayName ?? null;
  }
}
