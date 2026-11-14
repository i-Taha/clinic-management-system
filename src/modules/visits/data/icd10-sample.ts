/**
 * ICD-10 reference data shipped with the software: a tiny SYNTHETIC SAMPLE for development and demos.
 * It is NOT an official code list (CQ-021 is open: the official list and the subset size are to be chosen and approved
 * by the human/clinician). Rows are shown in the UI with this source note.
 *
 * Eight entries use well-known public ICD-10-CM codes with their official short titles (also present in the project's
 * shared test data); seven use obviously fake `SAMPLE-nnn` codes. To use an approved official list, import it with
 * `ImportIcd10Csv` (see docs/icd10-import.md); the import replaces these rows' source note.
 */
export const ICD10_SAMPLE_SOURCE = 'SAMPLE - not an official code list (CQ-021 open); replace via CSV import';

export interface Icd10SampleEntry {
  code: string;
  description: string;
}

export const ICD10_SAMPLE: readonly Icd10SampleEntry[] = [
  { code: 'J06.9', description: 'Acute upper respiratory infection, unspecified' },
  { code: 'I10', description: 'Essential (primary) hypertension' },
  { code: 'E11.9', description: 'Type 2 diabetes mellitus without complications' },
  { code: 'J00', description: 'Acute nasopharyngitis [common cold]' },
  { code: 'R50.9', description: 'Fever, unspecified' },
  { code: 'R51.9', description: 'Headache, unspecified' },
  { code: 'K21.9', description: 'Gastro-esophageal reflux disease without esophagitis' },
  { code: 'N39.0', description: 'Urinary tract infection, site not specified' },
  { code: 'SAMPLE-001', description: 'SAMPLE placeholder diagnosis 1 (not a real code)' },
  { code: 'SAMPLE-002', description: 'SAMPLE placeholder diagnosis 2 (not a real code)' },
  { code: 'SAMPLE-003', description: 'SAMPLE placeholder diagnosis 3 (not a real code)' },
  { code: 'SAMPLE-004', description: 'SAMPLE placeholder diagnosis 4 (not a real code)' },
  { code: 'SAMPLE-005', description: 'SAMPLE placeholder diagnosis 5 (not a real code)' },
  { code: 'SAMPLE-006', description: 'SAMPLE placeholder diagnosis 6 (not a real code)' },
  { code: 'SAMPLE-007', description: 'SAMPLE placeholder diagnosis 7 (not a real code)' },
];
