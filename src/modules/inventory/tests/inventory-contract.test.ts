import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import * as publicInterface from '..';
import { CreateHarness, DateOffset, InsertBatch, InsertItem, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

describe('INV public interface (index.ts contract)', () => {
  it('exports only the documented surface', () => {
    expect(Object.keys(publicInterface).sort()).toEqual(
      ['CreateModule', 'GetAvailableQuantity', 'GetItem', 'SearchCatalogue', 'manifest'].sort(),
    );
  });

  it('returns a ClinicModule with router, manifest, subscription and no provided ports', () => {
    expect(harness.module.code).toBe('INV');
    expect(harness.module.manifest).toBe(publicInterface.manifest);
    expect(harness.module.router).toBeDefined();
    expect(harness.module.provides).toBeUndefined();
    expect(harness.module.subscriptions?.map((subscription) => subscription.event)).toEqual(['PrescriptionIssued']);
  });

  it('SearchCatalogue / GetItem / GetAvailableQuantity work for other modules after CreateModule', () => {
    const itemId = InsertItem(harness, { name: 'SAMPLE Findable', unit: 'tablet' });
    InsertBatch(harness, itemId, 60, 9);
    InsertBatch(harness, itemId, -1, 100);
    InsertItem(harness, { name: 'Hidden', isActive: 0 });
    expect(publicInterface.SearchCatalogue('findable')).toEqual([
      expect.objectContaining({ itemId, name: 'SAMPLE Findable', unit: 'tablet', availableQuantity: 9 }),
    ]);
    expect(publicInterface.SearchCatalogue('hidden')).toEqual([]);
    expect(publicInterface.GetItem(itemId)).toMatchObject({ id: itemId, availableQuantity: 9, onHandQuantity: 109 });
    expect(publicInterface.GetItem('missing')).toBeNull();
    expect(publicInterface.GetAvailableQuantity(itemId)).toBe(9);
    expect(publicInterface.GetAvailableQuantity('missing')).toBe(0);
    expect(DateOffset(0)).toHaveLength(10);
  });

  it('stops serving the public functions after Shutdown', async () => {
    await harness.module.Shutdown?.();
    expect(() => publicInterface.GetAvailableQuantity('x')).toThrowError('not initialised');
  });
});

describe('module.manifest.json', () => {
  const manifest = JSON.parse(readFileSync(resolve(__dirname, '..', 'module.manifest.json'), 'utf8')) as typeof publicInterface.manifest;

  it('matches the component design', () => {
    expect(manifest.code).toBe('INV');
    expect(manifest.permissions).toEqual(['inventory.read', 'inventory.manage', 'inventory.dispense']);
    expect(manifest.eventsEmitted).toEqual(['DispensationRecorded', 'StockLow', 'StockNearExpiry']);
    expect(manifest.eventsConsumed).toEqual(['PrescriptionIssued']);
    expect(manifest.apiPrefixes).toEqual(['/inventory', '/dispensations']);
    expect(manifest.ui.navItems[0]).toMatchObject({ path: '/inventory', permission: 'inventory.read' });
  });
});
