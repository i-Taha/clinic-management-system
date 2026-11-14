import { describe, expect, it, vi } from 'vitest';

vi.mock('../../auth', () => ({
  ListDoctors: () => [{ id: 'doc-1', userId: 'u1', name: 'Dr. Alice Morgan', specialty: null, color: null }],
}));
vi.mock('../../patients', () => ({
  PatientExists: (id: string) => id === 'p-1',
  IsPatientActive: (id: string) => id === 'p-1',
  GetPatientDisplayName: (id: string, viewer: { userId: string | null; permissions: readonly string[] }) =>
    id === 'p-1' && viewer.permissions.includes('patients.read') ? 'Anderson, Amelia' : null,
}));

import { CreateDoctorDirectory, CreatePatientDirectory } from '../service/real-ports';
import { SYSTEM_ACTOR } from '../types/appointment-types';

describe('adapters to the PAT and AUT public interfaces', () => {
  it('patient directory delegates to PatientExists, IsPatientActive and GetPatientDisplayName with the viewer built from the actor', () => {
    const directory = CreatePatientDirectory();
    expect(directory.Exists('p-1')).toBe(true);
    expect(directory.Exists('p-2')).toBe(false);
    expect(directory.IsActive('p-1')).toBe(true);
    expect(directory.IsActive('p-2')).toBe(false);
    const actor = { ...SYSTEM_ACTOR, userId: 'u1', permissions: ['patients.read'] };
    expect(directory.DisplayName('p-1', actor)).toBe('Anderson, Amelia');
    expect(directory.DisplayName('p-1', SYSTEM_ACTOR)).toBeNull();
  });

  it('doctor directory returns active doctors only (AUT ListDoctors) as id + name', () => {
    const directory = CreateDoctorDirectory();
    expect(directory.Find('doc-1')).toEqual({ id: 'doc-1', name: 'Dr. Alice Morgan' });
    expect(directory.Find('someone-else')).toBeNull();
  });
});
