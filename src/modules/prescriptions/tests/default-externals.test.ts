import { describe, expect, it, vi } from 'vitest';

vi.mock('../../auth', () => ({
  ListDoctors: () => [{ id: 'staff-1', userId: 'user-1', name: 'Doc', specialty: null, color: null }],
  GetStaffProfile: (id: string) => (id === 'staff-1' ? { displayName: 'Doc One' } : null),
}));
vi.mock('../../inventory', () => ({
  SearchCatalogue: () => [{ itemId: 'i1', sku: 'S1', name: 'Item', category: 'medicine', unit: 'tablet', availableQuantity: 3 }],
  GetItem: (id: string) => (id === 'i1' ? { id: 'i1', name: 'Item', isActive: true } : id === 'i2' ? { id: 'i2', name: 'Flagged', isActive: true, isControlled: true } : null),
}));
vi.mock('../../patients', () => ({
  GetAllergies: () => ({ allergyStatus: 'none_known', allergies: [] }),
  GetPatientDisplayName: () => 'Last, First',
}));
vi.mock('../../visits', () => ({
  IsVisitOpen: (id: string) => id === 'open',
  GetVisitSummaryForBilling: (id: string) => (id === 'open' ? { patientId: 'p1' } : null),
}));

import { CreateDefaultExternals } from '../service/default-externals';

describe('default externals (adapters over the public interfaces of AUT, INV, PAT, VIS)', () => {
  const externals = CreateDefaultExternals();
  const viewer = { userId: 'u', username: 'u', roleId: 'doctor', sourceIp: null, permissions: [] };

  it('maps visits', () => {
    expect(externals.IsVisitOpen('open')).toBe(true);
    expect(externals.IsVisitOpen('x')).toBe(false);
    expect(externals.GetVisitPatientId('open')).toBe('p1');
    expect(externals.GetVisitPatientId('x')).toBeNull();
  });

  it('maps catalogue and drugs, including an optional isControlled flag', () => {
    expect(externals.SearchCatalogue('it', 5)).toEqual([{ itemId: 'i1', sku: 'S1', name: 'Item', unit: 'tablet', availableQuantity: 3 }]);
    expect(externals.FindDrug('i1')).toEqual({ itemId: 'i1', name: 'Item', isActive: true, isControlled: false });
    expect(externals.FindDrug('i2')?.isControlled).toBe(true);
    expect(externals.FindDrug('nope')).toBeNull();
  });

  it('maps staff and patient lookups', () => {
    expect(externals.FindDoctorStaffId('user-1')).toBe('staff-1');
    expect(externals.FindDoctorStaffId('user-9')).toBeNull();
    expect(externals.GetDoctorName('staff-1')).toBe('Doc One');
    expect(externals.GetDoctorName('x')).toBeNull();
    expect(externals.GetAllergies('p1', viewer)?.allergyStatus).toBe('none_known');
    expect(externals.GetPatientDisplayName('p1', viewer)).toBe('Last, First');
  });
});
