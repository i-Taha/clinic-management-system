/** Domain events emitted by PAT. Payloads carry the patient id only (no PHI), published after commit. */
export const PATIENT_EVENTS = [
  'PatientRegistered',
  'PatientUpdated',
  'PatientDeactivated',
  'PatientReactivated',
] as const;

export type PatientEventName = (typeof PATIENT_EVENTS)[number];
