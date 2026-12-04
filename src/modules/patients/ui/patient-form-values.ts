import type { PatientDto } from './patient-api';

/** All form fields as strings (what the inputs hold). Empty string = not provided. */
export interface FormValues {
  firstName: string;
  lastName: string;
  birthDate: string;
  sex: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  emergencyName: string;
  emergencyPhone: string;
  bloodGroup: string;
  notes: string;
}

export const EMPTY_VALUES: FormValues = {
  firstName: '',
  lastName: '',
  birthDate: '',
  sex: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  postalCode: '',
  emergencyName: '',
  emergencyPhone: '',
  bloodGroup: '',
  notes: '',
};

const Text = (value: string | null | undefined): string => value ?? '';

export function FromPatient(patient: PatientDto): FormValues {
  const contact = patient.emergencyContact;
  return {
    firstName: patient.firstName,
    lastName: patient.lastName,
    birthDate: Text(patient.birthDate),
    sex: patient.sex,
    phone: Text(patient.phone),
    email: Text(patient.email),
    address: Text(patient.address),
    city: Text(patient.city),
    state: Text(patient.state),
    postalCode: Text(patient.postalCode),
    emergencyName: Text(contact?.name),
    emergencyPhone: Text(contact?.phone),
    bloodGroup: Text(patient.bloodGroup),
    notes: Text(patient.notes),
  };
}

/** Optional text: '' stays '' (the server turns it into null). */
export function ToBody(values: FormValues): Record<string, unknown> {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    birthDate: values.birthDate,
    sex: values.sex,
    phone: values.phone.trim(),
    email: values.email.trim(),
    address: values.address.trim(),
    city: values.city.trim(),
    state: values.state.trim(),
    postalCode: values.postalCode.trim(),
    emergencyContact: { name: values.emergencyName.trim(), phone: values.emergencyPhone.trim() },
    ...(values.bloodGroup ? { bloodGroup: values.bloodGroup } : {}),
    notes: values.notes.trim(),
  };
}

/** Only the fields that differ from the loaded record are sent on edit (keeps the history precise). */
export function ToChangedBody(values: FormValues, original: FormValues): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  const simple = [
    'firstName',
    'lastName',
    'birthDate',
    'sex',
    'phone',
    'email',
    'address',
    'city',
    'state',
    'postalCode',
    'notes',
  ] as const;
  for (const key of simple) {
    if (values[key].trim() !== original[key].trim()) changes[key] = values[key].trim();
  }
  const contact: Record<string, string> = {};
  if (values.emergencyName.trim() !== original.emergencyName.trim())
    contact.name = values.emergencyName.trim();
  if (values.emergencyPhone.trim() !== original.emergencyPhone.trim())
    contact.phone = values.emergencyPhone.trim();
  if (Object.keys(contact).length > 0) changes.emergencyContact = contact;
  if (values.bloodGroup !== original.bloodGroup)
    changes.bloodGroup = values.bloodGroup === '' ? null : values.bloodGroup;
  return changes;
}

/** Maps server field names to the form (emergency contact errors arrive as emergencyContact.name etc.). */
export function FieldError(errors: Record<string, string[]> | undefined, field: string): string | undefined {
  return errors?.[field]?.[0];
}

const PHONE_REQUIRED_MESSAGE = 'Phone is required';
const SEX_REQUIRED_MESSAGE = 'Sex is required (F, M, X or U)';

/**
 * Required-field messages the form can know without the server (BUG-007). The registration flow runs the
 * duplicate check first, and that call validates only names and date of birth, so an empty Phone or Sex was
 * never reported. The messages match the server's wording; server messages win when both exist.
 */
export function MissingRequiredErrors(values: FormValues): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (values.phone.trim() === '') errors.phone = [PHONE_REQUIRED_MESSAGE];
  if (values.sex === '') errors.sex = [SEX_REQUIRED_MESSAGE];
  return errors;
}

/** Combines client-side required-field messages with the server's field errors (server first). */
export function MergeFieldErrors(
  server: Record<string, string[]> | undefined,
  client: Record<string, string[]>,
): Record<string, string[]> | undefined {
  const merged = { ...client, ...server };
  return Object.keys(merged).length > 0 ? merged : undefined;
}
