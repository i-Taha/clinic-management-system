
import type { Statement } from 'better-sqlite3';
import type { Db } from '../../../src/shared/db';
import type { SeedContext, SeedStep } from '../seed-types';

/**
 * Source note for every row below (G-12): the catalogue is a synthetic sample used to exercise the software.
 * It is NOT a clinical reference: only a name and a unit are given, no strengths, doses or indications.
 */
export const INV_SEED_SOURCE = 'synthetic sample, not clinical reference';

interface SampleBatch {
  lot: string;
  /** Days from the seeding date; negative = already expired (demonstrates the expiry block, G-10). */
  expiryInDays: number;
  quantity: number;
}

interface SampleItem {
  sku: string;
  name: string;
  category: 'medicine' | 'supply';
  unit: string;
  reorderLevel: number;
  batches: SampleBatch[];
}

const MS_PER_DAY = 86_400_000;

function Item(
  number: number,
  name: string,
  category: SampleItem['category'],
  unit: string,
  reorderLevel: number,
  batches: SampleBatch[],
): SampleItem {
  return { sku: `SAMPLE-${String(number).padStart(3, '0')}`, name: `SAMPLE ${name}`, category, unit, reorderLevel, batches };
}

function Lot(number: number, expiryInDays: number, quantity: number): SampleBatch {
  return { lot: `SAMPLE-LOT-${String(number).padStart(3, '0')}`, expiryInDays, quantity };
}

/** 25 items: 14 medicines (generic names), 11 supplies. Includes one expired batch, one near-expiry batch and one low-stock item. */
export const SAMPLE_ITEMS: readonly SampleItem[] = [
  Item(1, 'Paracetamol', 'medicine', 'tablet', 200, [Lot(1, 420, 600), Lot(2, 240, 400)]),
  Item(2, 'Ibuprofen', 'medicine', 'tablet', 150, [Lot(3, 365, 500)]),
  Item(3, 'Amoxicillin', 'medicine', 'capsule', 100, [Lot(4, 300, 300)]),
  Item(4, 'Cetirizine', 'medicine', 'tablet', 60, [Lot(5, -20, 40), Lot(6, 380, 120)]),
  Item(5, 'Loratadine', 'medicine', 'tablet', 60, [Lot(7, 500, 150)]),
  Item(6, 'Omeprazole', 'medicine', 'capsule', 80, [Lot(8, 12, 90), Lot(9, 450, 160)]),
  Item(7, 'Metformin', 'medicine', 'tablet', 120, [Lot(10, 330, 400)]),
  Item(8, 'Amlodipine', 'medicine', 'tablet', 90, [Lot(11, 610, 250)]),
  Item(9, 'Salbutamol inhaler', 'medicine', 'inhaler', 10, [Lot(12, 270, 4)]),
  Item(10, 'Oral rehydration salts', 'medicine', 'sachet', 50, [Lot(13, 700, 200)]),
  Item(11, 'Sodium chloride solution', 'medicine', 'bottle', 20, [Lot(14, 540, 60)]),
  Item(12, 'Chlorhexidine solution', 'medicine', 'bottle', 15, [Lot(15, 480, 40)]),
  Item(13, 'Povidone-iodine solution', 'medicine', 'bottle', 15, [Lot(16, 520, 35)]),
  Item(14, 'Hydrocortisone cream', 'medicine', 'tube', 12, [Lot(17, 400, 30)]),
  Item(15, 'Gauze swabs', 'supply', 'pack', 40, [Lot(18, 900, 120)]),
  Item(16, 'Elastic bandage', 'supply', 'roll', 25, [Lot(19, 1000, 70)]),
  Item(17, 'Disposable syringe', 'supply', 'piece', 300, [Lot(20, 800, 900)]),
  Item(18, 'Disposable gloves', 'supply', 'box', 30, [Lot(21, 760, 90)]),
  Item(19, 'Face masks', 'supply', 'box', 20, [Lot(22, 650, 55)]),
  Item(20, 'Alcohol swabs', 'supply', 'box', 25, [Lot(23, 600, 80)]),
  Item(21, 'Adhesive plasters', 'supply', 'box', 20, [Lot(24, 850, 45)]),
  Item(22, 'Cotton wool', 'supply', 'pack', 15, [Lot(25, 900, 30)]),
  Item(23, 'Thermometer probe covers', 'supply', 'box', 10, [Lot(26, 720, 25)]),
  Item(24, 'Sterile water', 'supply', 'bottle', 20, [Lot(27, 560, 50)]),
  Item(25, 'Blood glucose test strips', 'supply', 'box', 12, [Lot(28, 330, 28)]),
];

function ResolveSeedUserId(ctx: SeedContext): string | null {
  const preferred = ctx.db.prepare('SELECT id FROM users WHERE username = ?').get('pharmacist1') as
    | { id: string }
    | undefined;
  if (preferred) return preferred.id;
  const anyUser = ctx.db.prepare('SELECT id FROM users ORDER BY created_at LIMIT 1').get() as
    | { id: string }
    | undefined;
  return anyUser?.id ?? null;
}

function ExpiryDate(now: Date, offsetDays: number): string {
  return new Date(now.getTime() + offsetDays * MS_PER_DAY).toISOString().slice(0, 10);
}

interface SeedStatements {
  insertItem: Statement<unknown[]>;
  findItem: Statement<unknown[]>;
  insertBatch: Statement<unknown[]>;
  insertMovement: Statement<unknown[]>;
}

function PrepareStatements(db: Db): SeedStatements {
  return {
    insertItem: db.prepare(
      `INSERT OR IGNORE INTO inventory_items (id, sku, name, category, unit, reorder_level, is_controlled, is_active,
                                              created_at, created_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?)`,
    ),
    findItem: db.prepare('SELECT id FROM inventory_items WHERE sku = ?'),
    insertBatch: db.prepare(
      `INSERT OR IGNORE INTO inventory_batches (id, item_id, batch_number, expiry_date, quantity_on_hand,
                                                unit_cost_cents, received_at, created_by)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
    ),
    insertMovement: db.prepare(
      `INSERT INTO stock_movements (id, item_id, batch_id, movement_type, quantity_delta, reason, ref_type, ref_id,
                                    performed_by, occurred_at)
       VALUES (?, ?, ?, 'in', ?, ?, NULL, NULL, ?, ?)`,
    ),
  };
}

function SeedItem(ctx: SeedContext, statements: SeedStatements, item: SampleItem, userId: string): void {
  const nowIso = ctx.clock.NowIso();
  statements.insertItem.run(ctx.ids.NewId(), item.sku, item.name, item.category, item.unit, item.reorderLevel, nowIso, userId, nowIso);
  const itemId = (statements.findItem.get(item.sku) as { id: string }).id;
  for (const batch of item.batches) {
    const batchId = ctx.ids.NewId();
    const expiry = ExpiryDate(ctx.clock.Now(), batch.expiryInDays);
    const inserted = statements.insertBatch.run(batchId, itemId, batch.lot, expiry, batch.quantity, nowIso, userId);
    if (inserted.changes === 1) {
      const reason = `Seed opening stock (${INV_SEED_SOURCE})`;
      statements.insertMovement.run(ctx.ids.NewId(), itemId, batchId, batch.quantity, reason, userId, nowIso);
    }
  }
}

/**
 * Seed step for module INV (idempotent: rows are keyed by SKU and lot number; existing rows are left untouched).
 * Needs a user for the created_by columns, so it runs after the AUT seed (order 60 > 10).
 */
export const invSeedStep: SeedStep = {
  name: 'inv-seed',
  order: 60,
  Run(ctx: SeedContext) {
    const userId = ResolveSeedUserId(ctx);
    if (!userId) {
      ctx.logger.Warn('inv-seed skipped: no user exists yet (run the AUT seed first)');
      return;
    }
    const statements = PrepareStatements(ctx.db);
    ctx.db.transaction(() => {
      for (const item of SAMPLE_ITEMS) SeedItem(ctx, statements, item, userId);
    })();
    ctx.logger.Info('inv-seed done', { items: SAMPLE_ITEMS.length, source: INV_SEED_SOURCE });
  },
};
