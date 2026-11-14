import { beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '../../../shared/http';
import { BuildServices, type InventoryServices } from '../service/build-services';
import { CreateItemSchema, ListItemsQuerySchema, UpdateItemSchema } from '../validation/item-schemas';
import { Count, CreateHarness, InsertBatch, InsertItem, PHARMACIST_ACTOR, type Harness } from './test-harness';

let harness: Harness;
let services: InventoryServices;

beforeEach(() => {
  harness = CreateHarness();
  services = BuildServices(harness.ctx);
});

const base = { sku: 'SKU-1', name: 'SAMPLE Paracetamol', category: 'medicine' as const, unit: 'tablet', reorderLevel: 5 };

describe('ItemService (US-INV-001)', () => {
  it('creates an item, lists it and writes an audit row in the same transaction (TC-INV-001)', () => {
    const created = services.items.Create(PHARMACIST_ACTOR, base);
    expect(created).toMatchObject({ sku: 'SKU-1', isActive: true, availableQuantity: 0, reorderLevel: 5 });
    expect(services.items.List(ListItemsQuerySchema.parse({})).items.map((item) => item.id)).toEqual([created.id]);
    expect(harness.audit.map((event) => event.action)).toEqual(['inventory.item.create']);
    expect(harness.db.prepare('SELECT COUNT(*) AS n FROM fake_audit').get()).toEqual({ n: 1 });
  });

  it('rejects a duplicate SKU with 409 DUPLICATE_SKU (TC-INV-002)', () => {
    services.items.Create(PHARMACIST_ACTOR, base);
    expect(() => services.items.Create(PHARMACIST_ACTOR, { ...base, name: 'Other' })).toThrowError(
      expect.objectContaining({ status: 409, code: 'DUPLICATE_SKU' }),
    );
  });

  it('rejects a duplicate name and unit regardless of case (AC-INV-001-2)', () => {
    services.items.Create(PHARMACIST_ACTOR, base);
    expect(() =>
      services.items.Create(PHARMACIST_ACTOR, { ...base, sku: 'SKU-2', name: 'sample PARACETAMOL', unit: 'Tablet' }),
    ).toThrowError(expect.objectContaining({ code: 'DUPLICATE_ITEM' }));
    expect(
      services.items.Create(PHARMACIST_ACTOR, { ...base, sku: 'SKU-3', unit: 'ml' }).unit,
    ).toBe('ml');
    expect(Count(harness, 'inventory_items')).toBe(2);
  });

  it('refuses controlled-flagged items (BR-INV-06)', () => {
    expect(() => services.items.Create(PHARMACIST_ACTOR, { ...base, isControlled: true })).toThrowError(
      expect.objectContaining({ status: 422, code: 'BUSINESS_RULE_VIOLATION' }),
    );
    expect(Count(harness, 'inventory_items')).toBe(0);
  });

  it('accepts reorder level 0 and rejects negative or fractional levels (TC-INV-003)', () => {
    expect(CreateItemSchema.safeParse({ ...base, reorderLevel: 0 }).success).toBe(true);
    expect(CreateItemSchema.safeParse({ ...base, reorderLevel: -1 }).success).toBe(false);
    expect(CreateItemSchema.safeParse({ ...base, reorderLevel: 1.5 }).success).toBe(false);
    expect(CreateItemSchema.safeParse({ ...base, unexpected: 1 }).success).toBe(false);
    expect(CreateItemSchema.safeParse({ ...base, sku: 'bad sku!' }).success).toBe(false);
    expect(CreateItemSchema.parse({ sku: 'A', name: 'N', category: 'supply', unit: 'box' }).reorderLevel).toBe(0);
  });

  it('updates fields and deactivates; history is kept and the catalogue hides the item (AC-INV-001-3)', () => {
    const item = services.items.Create(PHARMACIST_ACTOR, base);
    InsertBatch(harness, item.id, 100, 10);
    const updated = services.items.Update(PHARMACIST_ACTOR, item.id, { reorderLevel: 8, isActive: false });
    expect(updated).toMatchObject({ reorderLevel: 8, isActive: false, onHandQuantity: 10 });
    expect(services.items.SearchCatalogue('Paracetamol')).toEqual([]);
    expect(services.items.Find(item.id)).not.toBeNull();
    expect(harness.audit.at(-1)?.summary).toBe('fields: reorderLevel,isActive');
  });

  it('rejects an update that would duplicate another item and unknown ids', () => {
    services.items.Create(PHARMACIST_ACTOR, base);
    const second = services.items.Create(PHARMACIST_ACTOR, { ...base, sku: 'SKU-2', name: 'Other' });
    expect(() => services.items.Update(PHARMACIST_ACTOR, second.id, { name: 'SAMPLE Paracetamol' })).toThrowError(
      expect.objectContaining({ code: 'DUPLICATE_ITEM' }),
    );
    expect(() => services.items.Update(PHARMACIST_ACTOR, 'missing', { name: 'x' })).toThrowError(AppError);
    expect(UpdateItemSchema.safeParse({}).success).toBe(false);
  });

  it('reports available quantity from non-expired batches only and flags low stock at or below the level', () => {
    const item = services.items.Create(PHARMACIST_ACTOR, base);
    InsertBatch(harness, item.id, -5, 50);
    InsertBatch(harness, item.id, 0, 7);
    InsertBatch(harness, item.id, 10, 5);
    const view = services.items.Get(item.id);
    expect(view).toMatchObject({ availableQuantity: 5, onHandQuantity: 62, isLowStock: true });
    expect(services.items.GetAvailableQuantity(item.id)).toBe(5);
    expect(services.items.GetAvailableQuantity('unknown')).toBe(0);
  });

  it('filters the list by text, category and low stock, and paginates', () => {
    const low = services.items.Create(PHARMACIST_ACTOR, { ...base, reorderLevel: 10 });
    InsertBatch(harness, low.id, 90, 3);
    const ok = services.items.Create(PHARMACIST_ACTOR, { ...base, sku: 'SKU-2', name: 'Gauze 50%_x', category: 'supply', unit: 'pack', reorderLevel: 1 });
    InsertBatch(harness, ok.id, 90, 30);
    const list = (query: object) => services.items.List(ListItemsQuerySchema.parse(query));
    expect(list({ lowStock: 'true' }).items.map((item) => item.id)).toEqual([low.id]);
    expect(list({ category: 'supply' }).items.map((item) => item.id)).toEqual([ok.id]);
    expect(list({ q: 'para' }).items).toHaveLength(1);
    expect(list({ q: '50%_x' }).items).toHaveLength(1);
    expect(list({ q: '%' }).items).toHaveLength(1);
    expect(list({ pageSize: 1, page: 2 })).toMatchObject({ total: 2, items: [{ id: low.id }] });
  });

  it('never flags low stock when the reorder level is 0 (alerting disabled for the item)', () => {
    const item = InsertItem(harness, { reorderLevel: 0 });
    expect(services.items.Get(item).isLowStock).toBe(false);
    expect(services.alerts.GetAlerts().lowStock).toEqual([]);
  });

  it('SearchCatalogue matches name or SKU and respects the limit', () => {
    services.items.Create(PHARMACIST_ACTOR, base);
    services.items.Create(PHARMACIST_ACTOR, { ...base, sku: 'ZZ-9', name: 'Zinc', unit: 'tablet' });
    expect(services.items.SearchCatalogue('zz-9').map((entry) => entry.name)).toEqual(['Zinc']);
    expect(services.items.SearchCatalogue('').length).toBe(2);
    expect(services.items.SearchCatalogue('', 1)).toHaveLength(1);
  });
});
