import { beforeEach, describe, expect, it } from 'vitest';
import { As, CreateRxHarness, PATIENT_ID, VISIT_ID, type RxHarness } from './helpers/rx-harness';

let h: RxHarness;
beforeEach(() => {
  h = CreateRxHarness();
});

const TEST_NAME = 'Fasting blood glucose';

async function Order(body: Record<string, unknown> = {}): Promise<string> {
  const response = await As(h, 'doctor')
    .post('/lab-orders')
    .send({ visitId: VISIT_ID, testName: TEST_NAME, priority: 'routine', ...body });
  if (response.status !== 201) throw new Error(`order failed ${response.status} ${JSON.stringify(response.body)}`);
  return response.body.data.id as string;
}

const result = (id: string, body: Record<string, unknown>, role = 'nurse') =>
  As(h, role).put(`/lab-orders/${id}/result`).send({ abnormalFlag: 'normal', ...body });

describe('US-RX-004 lab order', () => {
  it('TC-RX-011 doctor orders a configured test for an open visit; status ordered; audited in the transaction', async () => {
    const response = await As(h, 'doctor')
      .post('/lab-orders')
      .send({ visitId: VISIT_ID, testName: 'hemoglobin', priority: 'urgent', notes: 'fasting sample' });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      visitId: VISIT_ID,
      patientId: PATIENT_ID,
      testName: 'Hemoglobin',
      priority: 'urgent',
      status: 'ordered',
      notes: 'fasting sample',
      result: null,
    });
    expect(h.audits.find((entry) => entry.event.action === 'lab.order')?.inTransaction).toBe(true);
    const raw = h.db.prepare('SELECT notes_enc AS n FROM lab_orders').get() as { n: string };
    expect(raw.n).not.toContain('fasting sample');
  });

  it('priority defaults to routine', async () => {
    const response = await As(h, 'doctor').post('/lab-orders').send({ visitId: VISIT_ID, testName: TEST_NAME });
    expect(response.body.data.priority).toBe('routine');
  });

  it('TC-RX-012 rejects a missing test, a test outside the list, a bad priority and unknown fields', async () => {
    const post = (body: Record<string, unknown>) => As(h, 'doctor').post('/lab-orders').send({ visitId: VISIT_ID, ...body });
    expect((await post({})).status).toBe(400);
    expect((await post({ testName: '' })).status).toBe(400);
    const outside = await post({ testName: 'Not on the list' });
    expect(outside.status).toBe(400);
    expect(outside.body.error.fieldErrors.testName).toBeDefined();
    expect((await post({ testName: TEST_NAME, priority: 'asap' })).status).toBe(400);
    expect((await post({ testName: TEST_NAME, extra: 1 })).status).toBe(400);
  });

  it('the test list is configurable (JSON setting); an invalid setting falls back to the placeholder list', async () => {
    h.settings.set('rx.labTests', JSON.stringify(['Custom test A']));
    expect((await As(h, 'doctor').get('/lab-orders/tests')).body.data).toEqual(['Custom test A']);
    expect((await As(h, 'doctor').post('/lab-orders').send({ visitId: VISIT_ID, testName: 'Custom test A' })).status).toBe(201);
    expect((await As(h, 'doctor').post('/lab-orders').send({ visitId: VISIT_ID, testName: TEST_NAME })).status).toBe(400);
    h.settings.set('rx.labTests', 'not json');
    expect((await As(h, 'doctor').get('/lab-orders/tests')).body.data).toEqual([TEST_NAME, 'Hemoglobin']);
    h.settings.set('rx.labTests', '[]');
    expect((await As(h, 'doctor').get('/lab-orders/tests')).body.data).toEqual([TEST_NAME, 'Hemoglobin']);
  });

  it('requires an existing open visit', async () => {
    const missing = await As(h, 'doctor')
      .post('/lab-orders')
      .send({ visitId: '99999999-9999-4999-8999-999999999999', testName: TEST_NAME });
    expect(missing.status).toBe(404);
    h.world.openVisits.clear();
    const closed = await As(h, 'doctor').post('/lab-orders').send({ visitId: VISIT_ID, testName: TEST_NAME });
    expect(closed.status).toBe(409);
    expect(closed.body.error.code).toBe('VISIT_CLOSED');
  });

  it('lists orders with filters (audited) and cancels an order without a result', async () => {
    const id = await Order();
    await Order({ testName: 'Hemoglobin' });
    const all = await As(h, 'nurse').get(`/lab-orders?visitId=${VISIT_ID}`);
    expect(all.body.data).toHaveLength(2);
    expect((await As(h, 'nurse').get('/lab-orders?status=resulted')).body.data).toHaveLength(0);
    expect((await As(h, 'nurse').get('/lab-orders?status=weird')).status).toBe(400);
    expect(h.audits.some((entry) => entry.event.action === 'lab.read')).toBe(true);
    const cancelled = await As(h, 'doctor').post(`/lab-orders/${id}/cancel`).send({});
    expect(cancelled.body.data.status).toBe('cancelled');
    expect((await As(h, 'doctor').post(`/lab-orders/${id}/cancel`).send({})).status).toBe(409);
    expect((await As(h, 'doctor').post('/lab-orders/99999999-9999-4999-8999-999999999999/cancel').send({})).status).toBe(404);
  });
});

describe('US-RX-005 lab result entry', () => {
  it('TC-RX-013 nurse enters value, unit, reference text and an abnormal flag; saved with user and timestamp; LabResulted emitted', async () => {
    const id = await Order();
    const response = await result(id, {
      result: '140',
      unit: 'mg/dL',
      referenceRange: 'reference text entered by user',
      abnormalFlag: 'high',
      comment: 'repeat sample',
    });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      value: '140',
      unit: 'mg/dL',
      abnormalFlag: 'high',
      comment: 'repeat sample',
      enteredBy: 'user-nurse',
      enteredAt: '2026-11-14T10:00:00.000Z',
      history: [],
    });
    expect(h.published).toEqual([{ name: 'LabResulted', payload: { labOrderId: id } }]);
    const listed = await As(h, 'doctor').get(`/lab-orders?visitId=${VISIT_ID}`);
    expect(listed.body.data[0]).toMatchObject({ status: 'resulted', result: { value: '140', abnormalFlag: 'high' } });
    expect(h.audits.find((entry) => entry.event.action === 'lab.result')).toMatchObject({ inTransaction: true });
  });

  it('the abnormal flag is exactly what the user entered, never computed (140 flagged normal stays normal)', async () => {
    const id = await Order();
    const response = await result(id, { result: '140', abnormalFlag: 'normal' });
    expect(response.body.data.abnormalFlag).toBe('normal');
  });

  it('stores the result and comment encrypted (raw DB value is not plaintext)', async () => {
    const id = await Order();
    await result(id, { result: 'secret-result-text', comment: 'secret comment' });
    const raw = h.db.prepare('SELECT result_enc AS r, comment_enc AS c FROM lab_results').get() as { r: string; c: string };
    expect(raw.r).not.toContain('secret-result-text');
    expect(raw.c).not.toContain('secret comment');
  });

  it('TC-RX-014 an unknown order is 404; a cancelled order cannot receive a result', async () => {
    expect((await result('99999999-9999-4999-8999-999999999999', { result: '1' })).status).toBe(404);
    const id = await Order();
    await As(h, 'doctor').post(`/lab-orders/${id}/cancel`).send({});
    const response = await result(id, { result: '1' });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INVALID_STATE');
  });

  it.each([
    ['0', 200],
    ['100000', 200],
    ['99.5', 200],
    ['-1', 400],
    ['100001', 400],
    ['1e5', 200],
    ['positive', 200],
    ['1.2.3', 200],
  ])('TC-RX-015 numeric range boundary: "%s" -> %i', async (value, status) => {
    const id = await Order();
    expect((await result(id, { result: value })).status).toBe(status);
  });

  it('the numeric maximum is configurable (TC-RX-015)', async () => {
    h.settings.set('rx.labNumericMax', 50);
    const id = await Order();
    expect((await result(id, { result: '51' })).status).toBe(400);
    expect((await result(id, { result: '50' })).status).toBe(200);
  });

  it('requires a result and a valid flag; text values are allowed', async () => {
    const id = await Order();
    expect((await As(h, 'nurse').put(`/lab-orders/${id}/result`).send({ abnormalFlag: 'normal' })).status).toBe(400);
    expect((await As(h, 'nurse').put(`/lab-orders/${id}/result`).send({ result: '1', abnormalFlag: 'weird' })).status).toBe(400);
    expect((await As(h, 'nurse').put(`/lab-orders/${id}/result`).send({ result: '1' })).status).toBe(400);
    expect((await result(id, { result: 'Negative' })).body.data.value).toBe('Negative');
  });

  it('AC-RX-005-3 a correction keeps the previous value in history and audits the correction', async () => {
    const id = await Order();
    await result(id, { result: '85', unit: 'mg/dL', abnormalFlag: 'normal' });
    h.clock.Advance(60_000);
    const corrected = await result(id, { result: '95', unit: 'mg/dL', abnormalFlag: 'normal', comment: 'typo fixed' });
    expect(corrected.status).toBe(200);
    expect(corrected.body.data.value).toBe('95');
    expect(corrected.body.data.history).toEqual([
      expect.objectContaining({ value: '85', abnormalFlag: 'normal', enteredBy: 'user-nurse', enteredAt: '2026-11-14T10:00:00.000Z' }),
    ]);
    const third = await result(id, { result: '96' });
    expect(third.body.data.history.map((entry: { value: string }) => entry.value)).toEqual(['85', '95']);
    expect((h.db.prepare('SELECT COUNT(*) AS n FROM lab_results').get() as { n: number }).n).toBe(1);
    expect(h.audits.filter((entry) => entry.event.action === 'lab.result.correct')).toHaveLength(2);
  });

  it('audit rows carry no result values (PHI-free)', async () => {
    const id = await Order();
    await result(id, { result: '987654' });
    expect(JSON.stringify(h.audits.map((entry) => entry.event))).not.toContain('987654');
  });
});
