import { beforeEach, describe, expect, it } from 'vitest';
import { StatusFromLines } from '../service/dispense-ports';
import { AMOXICILLIN_ID, CreateDraft, CreateIssued, CreateRxHarness, Line, type RxHarness } from './helpers/rx-harness';

let h: RxHarness;
beforeEach(() => {
  h = CreateRxHarness();
});

function Ports() {
  const { prescriptionReader, prescriptionDispenseCallback } = h.module.provides ?? {};
  if (!prescriptionReader || !prescriptionDispenseCallback) throw new Error('ports not provided');
  return { reader: prescriptionReader, callback: prescriptionDispenseCallback };
}

const statusOf = (id: string): string => (h.db.prepare('SELECT status FROM prescriptions WHERE id = ?').get(id) as { status: string }).status;
const dispensed = (lineId: string): number =>
  (h.db.prepare('SELECT dispensed_quantity AS n FROM prescription_lines WHERE id = ?').get(lineId) as { n: number }).n;

describe('StatusFromLines', () => {
  it('derives the status from line quantities', () => {
    expect(StatusFromLines([{ quantity: 4, dispensedQuantity: 0 }])).toBe('issued');
    expect(StatusFromLines([{ quantity: 4, dispensedQuantity: 1 }])).toBe('partially_dispensed');
    expect(StatusFromLines([{ quantity: 4, dispensedQuantity: 4 }])).toBe('dispensed');
    expect(
      StatusFromLines([
        { quantity: 4, dispensedQuantity: 4 },
        { quantity: 2, dispensedQuantity: 0 },
      ]),
    ).toBe('partially_dispensed');
    expect(StatusFromLines([])).toBe('issued');
  });
});

describe('prescriptionReader port', () => {
  it('GetPrescriptionLineForDispense returns the line with patient, item and status; null when unknown', async () => {
    const { id, lineIds } = await CreateIssued(h);
    const line = Ports().reader.GetPrescriptionLineForDispense(lineIds[0] as string);
    expect(line).toMatchObject({
      lineId: lineIds[0],
      prescriptionId: id,
      itemId: expect.any(String),
      quantity: 10,
      dispensedQuantity: 0,
      prescriptionStatus: 'issued',
    });
    expect(Ports().reader.GetPrescriptionLineForDispense('missing')).toBeNull();
  });

  it('ListIssuedLinesForDispense lists only issued / partially dispensed lines with quantity left', async () => {
    const issued = await CreateIssued(h);
    await CreateDraft(h, { lines: [Line({ itemId: AMOXICILLIN_ID })] });
    const done = await CreateIssued(h, { lines: [Line({ itemId: AMOXICILLIN_ID }), Line({ itemId: undefined, drugName: 'Free text drug', quantity: 3 })] });
    Ports().callback.ApplyDispensedQuantity(done.lineIds[0] as string, 10, h.db);
    const list = Ports().reader.ListIssuedLinesForDispense();
    expect(list.map((line) => line.lineId).sort()).toEqual([issued.lineIds[0], done.lineIds[1]].sort());
    expect(list.every((line) => ['issued', 'partially_dispensed'].includes(line.prescriptionStatus))).toBe(true);
  });
});

describe('prescriptionDispenseCallback port', () => {
  it('updates the line and moves issued -> partially_dispensed -> dispensed', async () => {
    const { id, lineIds } = await CreateIssued(h);
    const lineId = lineIds[0] as string;
    Ports().callback.ApplyDispensedQuantity(lineId, 4, h.db);
    expect(dispensed(lineId)).toBe(4);
    expect(statusOf(id)).toBe('partially_dispensed');
    Ports().callback.ApplyDispensedQuantity(lineId, 6, h.db);
    expect(dispensed(lineId)).toBe(10);
    expect(statusOf(id)).toBe('dispensed');
  });

  it('a prescription with two lines is dispensed only when every line is complete', async () => {
    const { id, lineIds } = await CreateIssued(h, { lines: [Line({ quantity: 2 }), Line({ itemId: AMOXICILLIN_ID, quantity: 2 })] });
    Ports().callback.ApplyDispensedQuantity(lineIds[0] as string, 2, h.db);
    expect(statusOf(id)).toBe('partially_dispensed');
    Ports().callback.ApplyDispensedQuantity(lineIds[1] as string, 2, h.db);
    expect(statusOf(id)).toBe('dispensed');
  });

  it('throws on over-dispensing (boundary: exactly remaining ok, one more fails) and changes nothing', async () => {
    const { id, lineIds } = await CreateIssued(h);
    const lineId = lineIds[0] as string;
    expect(() => Ports().callback.ApplyDispensedQuantity(lineId, 11, h.db)).toThrowError(/exceed/);
    expect(dispensed(lineId)).toBe(0);
    expect(statusOf(id)).toBe('issued');
    Ports().callback.ApplyDispensedQuantity(lineId, 10, h.db);
    expect(() => Ports().callback.ApplyDispensedQuantity(lineId, 1, h.db)).toThrowError();
    expect(dispensed(lineId)).toBe(10);
  });

  it('rejects invalid quantities, unknown lines, draft and cancelled prescriptions', async () => {
    const { lineIds } = await CreateIssued(h);
    const lineId = lineIds[0] as string;
    expect(() => Ports().callback.ApplyDispensedQuantity(lineId, 0, h.db)).toThrowError();
    expect(() => Ports().callback.ApplyDispensedQuantity(lineId, 1.5, h.db)).toThrowError();
    expect(() => Ports().callback.ApplyDispensedQuantity('missing', 1, h.db)).toThrowError(/not found/);
    const draft = await CreateDraft(h, { lines: [Line({ itemId: AMOXICILLIN_ID })] });
    expect(() => Ports().callback.ApplyDispensedQuantity(draft.lineIds[0] as string, 1, h.db)).toThrowError(/issued/);
    h.db.prepare("UPDATE prescriptions SET status = 'cancelled' WHERE id = ?").run(draft.id);
    expect(() => Ports().callback.ApplyDispensedQuantity(draft.lineIds[0] as string, 1, h.db)).toThrowError();
  });

  it('runs on the db handle it is given: INV rolling back its transaction also rolls back RX changes', async () => {
    const { id, lineIds } = await CreateIssued(h);
    const lineId = lineIds[0] as string;
    expect(() =>
      h.ctx.WithTransaction((db) => {
        Ports().callback.ApplyDispensedQuantity(lineId, 3, db);
        throw new Error('INV failed afterwards');
      }),
    ).toThrowError('INV failed afterwards');
    expect(dispensed(lineId)).toBe(0);
    expect(statusOf(id)).toBe('issued');
  });

  it('writes a PHI-free audit row inside the same transaction', async () => {
    const { lineIds } = await CreateIssued(h);
    h.ctx.WithTransaction((db) => Ports().callback.ApplyDispensedQuantity(lineIds[0] as string, 1, db));
    const audit = h.audits.find((entry) => entry.event.action === 'rx.dispense.applied');
    expect(audit?.inTransaction).toBe(true);
    expect(audit?.event.summary).toContain('status=partially_dispensed');
  });
});

describe('DispensationRecorded consumer', () => {
  it('declares exactly the documented subscription and is idempotent', async () => {
    const subscription = h.module.subscriptions?.[0];
    expect(h.module.subscriptions).toHaveLength(1);
    expect(subscription?.event).toBe('DispensationRecorded');
    const { id, lineIds } = await CreateIssued(h);
    const lineId = lineIds[0] as string;
    // Simulate a drift (status not yet updated) then replay the same event twice.
    h.db.prepare('UPDATE prescription_lines SET dispensed_quantity = 10 WHERE id = ?').run(lineId);
    const payload = { dispensationId: 'd1', prescriptionLineId: lineId, quantity: 10 };
    (subscription?.handler as (payload: unknown) => void)(payload);
    (subscription?.handler as (payload: unknown) => void)(payload);
    expect(statusOf(id)).toBe('dispensed');
    expect(dispensed(lineId)).toBe(10);
  });

  it('ignores unknown lines and cancelled prescriptions', async () => {
    const handler = h.module.subscriptions?.[0]?.handler as (payload: unknown) => void;
    expect(() => handler({ dispensationId: 'd', prescriptionLineId: 'missing', quantity: 1 })).not.toThrow();
    const { id, lineIds } = await CreateDraft(h);
    h.db.prepare("UPDATE prescriptions SET status = 'cancelled' WHERE id = ?").run(id);
    handler({ dispensationId: 'd', prescriptionLineId: lineIds[0], quantity: 1 });
    expect(statusOf(id)).toBe('cancelled');
  });
});
