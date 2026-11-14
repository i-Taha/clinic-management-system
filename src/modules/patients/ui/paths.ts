/** Absolute UI paths (the shell mounts this module under /patients; absolute links avoid splat-relative surprises). */
export const PATIENTS_BASE = '/patients';

export const PatientPaths = {
  list: PATIENTS_BASE,
  register: `${PATIENTS_BASE}/new`,
  detail: (id: string): string => `${PATIENTS_BASE}/${id}`,
  edit: (id: string): string => `${PATIENTS_BASE}/${id}/edit`,
};
