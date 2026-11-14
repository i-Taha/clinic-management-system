import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SessionContext } from '../../../shared/contracts';
import type { ModuleContext } from '../../../shared/module-api';
import { CreateModule as CreateInventory } from '../../inventory';
import {
  AMOXICILLIN_ID,
  BuildApp,
  CreateIssued,
  CreateRxHarness,
  Line,
  PARACETAMOL_ID,
  UserIdFor,
  type RxHarness,
} from './helpers/rx-harness';

let h: RxHarness;
let inventoryApp: ReturnType<typeof BuildApp>;

/** RX and the REAL INV module on one database; INV reaches RX only through the provided ports. */
beforeEach(() => {
  h = CreateRxHarness();
  const ports = h.module.provides;
  if (!ports?.prescriptionReader || !ports.prescriptionDispenseCallback) throw new Error('RX ports missing');
  const inventoryCtx = {
    ...h.ctx,
    code: 'INV',
    ports: { ...h.ctx.ports, prescriptionReader: ports.prescriptionReader, prescriptionDispenseCallback: ports.prescriptionDispenseCallback },
  } as unknown as ModuleContext;
  const inventory = CreateInventory(inventoryCtx);
  const pharmacist = (): SessionContext => ({
    ...h.Session('pharmacist'),
    permissions: ['inventory.read', 'inventory.dispense', 'rx.read'],
  });
  inventoryApp = BuildApp(inventory, pharmacist);
  for (const itemId of [PARACETAMOL_ID, AMOXICILLIN_ID]) {
    h.db
      .prepare(
        `INSERT INTO inventory_batches (id, item_id, batch_number, expiry_date, quantity_on_hand, received_at, created_by)
         VALUES (?, ?, ?, '2099-01-01', 100, '2026-01-01T00:00:00.000Z', ?)`,
      )
      .run(`b-${itemId}`, itemId, `LOT-${itemId.slice(-1)}`, UserIdFor('admin'));
  }
});

const dispense = (lineId: string, quantity: number, key: string) =>
  request(inventoryApp)
    .post('/api/v1/dispensations')
    .set('x-test-role', 'pharmacist')
    .set('Idempotency-Key', key)
    .send({ prescriptionLineId: lineId, quantity });

const statusOf = (id: string): string => (h.db.prepare('SELECT status FROM prescriptions WHERE id = ?').get(id) as { status: string }).status;

describe('RX <-> INV through the real ports', () => {
  it('the INV worklist shows RX issued lines and dispensing moves the prescription to partially_dispensed then dispensed', async () => {
    const { id, lineIds } = await CreateIssued(h);
    const worklist = await request(inventoryApp).get('/api/v1/dispensations/worklist').set('x-test-role', 'pharmacist');
    expect(worklist.status).toBe(200);
    expect(JSON.stringify(worklist.body.data)).toContain(lineIds[0]);

    const first = await dispense(lineIds[0] as string, 4, 'idem-key-0001');
    expect(first.status).toBe(201);
    expect(statusOf(id)).toBe('partially_dispensed');
    expect(h.published.some((event) => event.name === 'DispensationRecorded')).toBe(true);

    const second = await dispense(lineIds[0] as string, 6, 'idem-key-0002');
    expect(second.status).toBe(201);
    expect(statusOf(id)).toBe('dispensed');
    expect((h.db.prepare('SELECT dispensed_quantity AS n FROM prescription_lines WHERE id = ?').get(lineIds[0]) as { n: number }).n).toBe(10);
  });

  it('INV refuses to over-dispense and rolls back; a cancelled prescription cannot be dispensed', async () => {
    const { id, lineIds } = await CreateIssued(h);
    const tooMuch = await dispense(lineIds[0] as string, 11, 'idem-key-0003');
    expect(tooMuch.status).toBeGreaterThanOrEqual(400);
    expect(statusOf(id)).toBe('issued');
    const stock = h.db.prepare('SELECT quantity_on_hand AS n FROM inventory_batches WHERE item_id = ?').get(PARACETAMOL_ID) as { n: number };
    expect(stock.n).toBe(100);

    const other = await CreateIssued(h, { lines: [Line({ itemId: AMOXICILLIN_ID })] });
    h.db.prepare("UPDATE prescriptions SET status = 'cancelled' WHERE id = ?").run(other.id);
    expect((await dispense(other.lineIds[0] as string, 1, 'idem-key-0004')).status).toBeGreaterThanOrEqual(400);
  });
});
