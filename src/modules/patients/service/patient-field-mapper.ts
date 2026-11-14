import type { PatientChanges, PatientFieldName, PatientFields, PatientRecord } from '../types/patient-types';
import type { CreatePatientInput, UpdatePatientInput } from '../validation/patient-schemas';

const FIELD_ORDER: PatientFieldName[] = [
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
  'emergencyContactName',
  'emergencyContactPhone',
  'bloodGroup',
  'notes',
];

const OrNull = <T>(value: T | null | undefined): T | null => (value === undefined ? null : value);

/** Create payload -> full writable field set (absent optionals become null). */
export function ToPatientFields(input: CreatePatientInput): PatientFields {
  const contact = OrNull(input.emergencyContact);
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    birthDate: input.birthDate,
    sex: input.sex,
    phone: input.phone,
    email: OrNull(input.email),
    address: OrNull(input.address),
    city: OrNull(input.city),
    state: OrNull(input.state),
    postalCode: OrNull(input.postalCode),
    emergencyContactName: contact ? OrNull(contact.name) : null,
    emergencyContactPhone: contact ? OrNull(contact.phone) : null,
    bloodGroup: OrNull(input.bloodGroup),
    notes: OrNull(input.notes),
  };
}

/** Update payload -> only the keys the client actually sent (undefined = untouched, null = cleared). */
export function ToPatientChanges(input: UpdatePatientInput): PatientChanges {
  const changes: Record<string, string | null> = {};
  const assign = (name: PatientFieldName, value: string | null | undefined): void => {
    if (value !== undefined) changes[name] = value;
  };
  assign('firstName', input.firstName);
  assign('lastName', input.lastName);
  assign('birthDate', input.birthDate);
  assign('sex', input.sex);
  assign('phone', input.phone);
  assign('email', input.email);
  assign('address', input.address);
  assign('city', input.city);
  assign('state', input.state);
  assign('postalCode', input.postalCode);
  assign('emergencyContactName', input.emergencyContact?.name);
  assign('emergencyContactPhone', input.emergencyContact?.phone);
  assign('bloodGroup', input.bloodGroup);
  assign('notes', input.notes);
  return changes as PatientChanges;
}

export function CurrentFields(record: PatientRecord): PatientFields {
  return {
    firstName: record.firstName,
    lastName: record.lastName,
    birthDate: record.birthDate,
    sex: record.sex,
    phone: record.phone,
    email: record.email,
    address: record.address,
    city: record.city,
    state: record.state,
    postalCode: record.postalCode,
    emergencyContactName: record.emergencyContactName,
    emergencyContactPhone: record.emergencyContactPhone,
    bloodGroup: record.bloodGroup,
    notes: record.notes,
  };
}

/** Keeps only the changes whose value really differs from the current record; returns them in a stable order. */
export function EffectiveChanges(current: PatientFields, changes: PatientChanges): PatientChanges {
  const effective: Record<string, unknown> = {};
  for (const name of FIELD_ORDER) {
    if (!(name in changes)) continue;
    const next = changes[name] ?? null;
    const previous = current[name] ?? null;
    if (next !== previous) effective[name] = next;
  }
  return effective as PatientChanges;
}
