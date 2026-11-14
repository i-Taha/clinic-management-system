import { AppError } from '../../../shared/http';
import type { ItemWithQuantities } from '../repository/item-repository';
import type { CatalogueEntry, Actor, ItemRow, ItemView } from '../types/inventory-types';
import type { CreateItemInput, ListItemsQuery, UpdateItemInput } from '../validation/item-schemas';
import { BuildAudit, Today, type InventoryDeps } from './inventory-deps';

export function ToItemView(row: ItemWithQuantities): ItemView {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    unit: row.unit,
    reorderLevel: row.reorderLevel,
    isActive: row.isActive === 1,
    availableQuantity: row.availableQuantity,
    onHandQuantity: row.onHandQuantity,
    isLowStock: row.reorderLevel > 0 && row.availableQuantity <= row.reorderLevel,
  };
}

export class ItemService {
  constructor(private readonly deps: InventoryDeps) {}

  Create(actor: Actor, input: CreateItemInput): ItemView {
    const { ctx, items } = this.deps;
    if (input.isControlled === true) {
      throw AppError.BusinessRule('BR-INV-06', 'Controlled-substance items are not supported in this version');
    }
    if (items.ExistsBySku(input.sku)) {
      throw AppError.Conflict('DUPLICATE_SKU', 'An item with this SKU already exists');
    }
    if (items.ExistsByNameAndUnit(input.name, input.unit, null)) {
      throw AppError.Conflict('DUPLICATE_ITEM', 'An item with this name and unit already exists');
    }
    const now = ctx.clock.NowIso();
    const row: ItemRow = {
      id: ctx.ids.NewId(),
      sku: input.sku,
      name: input.name,
      category: input.category,
      unit: input.unit,
      reorderLevel: input.reorderLevel,
      isControlled: 0,
      isActive: 1,
      createdAt: now,
      createdBy: actor.userId,
      updatedAt: now,
    };
    ctx.WithTransaction((db) => {
      items.Insert(row);
      ctx.ports.audit.Record(
        BuildAudit(actor, 'inventory.item.create', 'inventory_item', row.id, 'item created'),
        db,
      );
    });
    return this.Get(row.id);
  }

  Update(actor: Actor, id: string, input: UpdateItemInput): ItemView {
    const { ctx, items } = this.deps;
    const current = items.FindById(id, Today(ctx));
    if (!current) throw AppError.NotFound('Item not found');
    const name = input.name ?? current.name;
    const unit = input.unit ?? current.unit;
    if ((input.name !== undefined || input.unit !== undefined) && items.ExistsByNameAndUnit(name, unit, id)) {
      throw AppError.Conflict('DUPLICATE_ITEM', 'An item with this name and unit already exists');
    }
    const fields = Object.keys(input).join(',');
    ctx.WithTransaction((db) => {
      items.Update(id, input, ctx.clock.NowIso());
      ctx.ports.audit.Record(
        BuildAudit(actor, 'inventory.item.update', 'inventory_item', id, `fields: ${fields}`),
        db,
      );
    });
    return this.Get(id);
  }

  Get(id: string): ItemView {
    const row = this.deps.items.FindById(id, Today(this.deps.ctx));
    if (!row) throw AppError.NotFound('Item not found');
    return ToItemView(row);
  }

  Find(id: string): ItemView | null {
    const row = this.deps.items.FindById(id, Today(this.deps.ctx));
    return row ? ToItemView(row) : null;
  }

  List(query: ListItemsQuery): { items: ItemView[]; total: number } {
    const { rows, total } = this.deps.items.List(
      {
        q: query.q || undefined,
        category: query.category,
        lowStock: query.lowStock === 'true' ? true : undefined,
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
      },
      Today(this.deps.ctx),
    );
    return { items: rows.map(ToItemView), total };
  }

  /** Active catalogue entries for the prescription drug picker (RX). */
  SearchCatalogue(query: string, limit = 20): CatalogueEntry[] {
    const rows = this.deps.items.Search(query.trim(), limit, Today(this.deps.ctx));
    return rows.map((row) => ({
      itemId: row.id,
      sku: row.sku,
      name: row.name,
      category: row.category,
      unit: row.unit,
      availableQuantity: row.availableQuantity,
    }));
  }

  /** Units that may be dispensed today: non-expired batches only. 0 for unknown items. */
  GetAvailableQuantity(itemId: string): number {
    return this.deps.items.FindById(itemId, Today(this.deps.ctx))?.availableQuantity ?? 0;
  }
}
