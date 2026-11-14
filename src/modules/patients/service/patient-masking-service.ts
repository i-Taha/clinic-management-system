import type { PatientDto, PatientRecord, ViewMode } from '../types/patient-types';
import { AgeBand, AgeOn, MaskEmail, MaskPhone } from '../validation/patient-rules';

export const FULL_READ_PERMISSION = 'patients.read_full';

export interface MaskingContext {
  today: string;
  privacyNoticeAcknowledged: boolean;
}

/**
 * Role-based PHI masking (US-PAT-008, security-design 4.3). Applied in ONE place - the DTO mapper - so no endpoint
 * can forget it. Masked keys are absent from the response, not hidden (AC-PAT-008-3).
 */
export class PatientMaskingService {
  /** `MaskFor`: the view a permission set is entitled to. Deny by default: anything but read_full is masked. */
  MaskFor(permissions: readonly string[]): ViewMode {
    return permissions.includes(FULL_READ_PERMISSION) ? 'full' : 'masked';
  }

  ToDto(record: PatientRecord, view: ViewMode, context: MaskingContext): PatientDto {
    const base = {
      id: record.id,
      mrn: record.mrn,
      firstName: record.firstName,
      lastName: record.lastName,
      sex: record.sex,
      isActive: record.isActive,
      view,
      privacyNoticeAcknowledged: context.privacyNoticeAcknowledged,
    };
    const age = AgeOn(record.birthDate, context.today);
    if (view === 'masked') {
      return {
        ...base,
        ageBand: AgeBand(age),
        phone: MaskPhone(record.phone),
        email: MaskEmail(record.email),
      };
    }
    return {
      ...base,
      birthDate: record.birthDate,
      age,
      phone: record.phone,
      email: record.email,
      address: record.address,
      city: record.city,
      state: record.state,
      postalCode: record.postalCode,
      emergencyContact: { name: record.emergencyContactName, phone: record.emergencyContactPhone },
      bloodGroup: record.bloodGroup,
      notes: record.notes,
      deactivatedAt: record.deactivatedAt,
      deactivationReason: record.deactivationReason,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
