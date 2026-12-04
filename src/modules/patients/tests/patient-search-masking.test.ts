import { beforeEach, describe, expect, it } from 'vitest';
import { As, Register } from './helpers/api-helpers';
import { CreateTestKit, ValidPatient, type TestKit } from './helpers/test-kit';

let kit: TestKit;
beforeEach(() => {
  kit = CreateTestKit();
});

async function SeedThree(): Promise<void> {
  await Register(kit);
  await Register(kit, {
    firstName: 'Liam',
    lastName: 'Andrews',
    birthDate: '1985-02-03',
    phone: '202-555-0111',
  });
  await Register(kit, {
    firstName: 'Noah',
    lastName: 'Bennett',
    birthDate: '2000-12-31',
    phone: '202-555-0112',
  });
}

describe('US-PAT-002 search', () => {
  it('TC-PAT-006/AC-002-1: partial last name finds matching patients, sorted by name', async () => {
    await SeedThree();
    const response = await As(kit, 'receptionist').get('/patients?q=and');
    expect(response.status).toBe(200);
    expect(response.body.data.map((p: { lastName: string }) => p.lastName)).toEqual(['Anderson', 'Andrews']);
    expect(response.body.meta).toMatchObject({ page: 1, pageSize: 25, total: 2 });
  });

  it('narrows a longer prefix after the 3-character bucket', async () => {
    await SeedThree();
    const response = await As(kit, 'receptionist').get('/patients?q=anders');
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].lastName).toBe('Anderson');
  });

  it('PERF-02: a name search returns one sorted page with total and hasMore (only that page is fully loaded)', async () => {
    await SeedThree();
    const first = await As(kit, 'receptionist').get('/patients?q=and&pageSize=1');
    expect(first.body.data.map((p: { lastName: string }) => p.lastName)).toEqual(['Anderson']);
    expect(first.body.meta).toMatchObject({ page: 1, pageSize: 1, total: 2, hasMore: true });
    const second = await As(kit, 'receptionist').get('/patients?q=and&pageSize=1&page=2');
    expect(second.body.data.map((p: { lastName: string }) => p.lastName)).toEqual(['Andrews']);
    expect(second.body.meta).toMatchObject({ total: 2, hasMore: false });
    const beyond = await As(kit, 'receptionist').get('/patients?q=and&pageSize=1&page=5');
    expect(beyond.body.data).toEqual([]);
    expect(beyond.body.meta).toMatchObject({ total: 2, hasMore: false });
    const mrn = await As(kit, 'receptionist').get('/patients?q=MRN-000002&pageSize=1');
    expect(mrn.body.meta).toMatchObject({ total: 1, hasMore: false });
  });

  it('AC-002-2: exact MRN returns exactly that patient', async () => {
    await SeedThree();
    const response = await As(kit, 'receptionist').get('/patients?q=MRN-000002');
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].mrn).toBe('MRN-000002');
  });

  it('finds by phone, by date of birth and by "first last"', async () => {
    await SeedThree();
    const byPhone = await As(kit, 'receptionist').get(`/patients?q=${encodeURIComponent('(202) 555-0111')}`);
    expect(byPhone.body.data.map((p: { firstName: string }) => p.firstName)).toEqual(['Liam']);
    const byDob = await As(kit, 'receptionist').get('/patients?q=2000-12-31');
    expect(byDob.body.data.map((p: { firstName: string }) => p.firstName)).toEqual(['Noah']);
    const byName = await As(kit, 'receptionist').get(`/patients?q=${encodeURIComponent('Amelia Anderson')}`);
    expect(byName.body.data).toHaveLength(1);
  });

  it('TC-PAT-007: no match returns an empty list (not an error)', async () => {
    await SeedThree();
    const response = await As(kit, 'receptionist').get('/patients?q=Zzzzzz');
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });

  it('TC-PAT-008: minimum query length (2 chars -> 400 hint, 3 chars -> results)', async () => {
    await SeedThree();
    const short = await As(kit, 'receptionist').get('/patients?q=an');
    expect(short.status).toBe(400);
    expect(short.body.error.fieldErrors.q[0]).toMatch(/at least 3/);
    expect((await As(kit, 'receptionist').get('/patients?q=ben')).status).toBe(200);
  });

  it('TC-PAT-009/AC-002-4: SQL metacharacters are plain text (no error, no leak)', async () => {
    await SeedThree();
    for (const payload of [
      "' OR '1'='1",
      "'; DROP TABLE patients; --",
      '1 UNION SELECT * FROM users',
      '%%%',
    ]) {
      const response = await As(kit, 'receptionist').get(`/patients?q=${encodeURIComponent(payload)}`);
      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
    }
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 3 });
  });

  it('AC-002-5: audits a patient.search event with the query SHAPE only, never the search text (TC-PAT-028)', async () => {
    await SeedThree();
    await As(kit, 'receptionist').get('/patients?q=Anderson');
    const search = kit.audits.filter((entry) => entry.event.action === 'patient.search').at(-1);
    expect(search?.inTransaction).toBe(true);
    expect(search?.event.summary).toContain('shape=name');
    expect(JSON.stringify(search?.event).toLowerCase()).not.toContain('anderson');
  });

  it('paginates with default page size 25 and honours page/pageSize (max 100)', async () => {
    for (let index = 0; index < 27; index += 1) {
      await Register(kit, {
        firstName: `Test${String.fromCharCode(97 + (index % 26))}`,
        lastName: 'Pagesmith',
        birthDate: `1980-01-${String((index % 27) + 1).padStart(2, '0')}`,
        phone: `202-555-${String(1000 + index)}`,
      });
    }
    const first = await As(kit, 'receptionist').get('/patients');
    expect(first.body.data).toHaveLength(25);
    expect(first.body.meta).toMatchObject({ page: 1, pageSize: 25, total: 27 });
    const second = await As(kit, 'receptionist').get('/patients?page=2');
    expect(second.body.data).toHaveLength(2);
    const small = await As(kit, 'receptionist').get('/patients?q=Pagesmith&pageSize=10&page=3');
    expect(small.body.data).toHaveLength(7);
    expect((await As(kit, 'receptionist').get('/patients?pageSize=101')).status).toBe(400);
  });

  it('rejects unknown query parameters', async () => {
    expect((await As(kit, 'receptionist').get('/patients?foo=1')).status).toBe(400);
  });

  it('hides deactivated patients by default; active=false / all include them (AC-006-1)', async () => {
    const { id } = await Register(kit);
    await As(kit, 'admin').post(`/patients/${id}/deactivate`).send({ reason: 'moved away' });
    expect((await As(kit, 'receptionist').get('/patients?q=Anderson')).body.data).toEqual([]);
    expect((await As(kit, 'receptionist').get('/patients?q=Anderson&active=false')).body.data).toHaveLength(
      1,
    );
    expect((await As(kit, 'receptionist').get('/patients?active=all')).body.data).toHaveLength(1);
  });
});

describe('US-PAT-008 PHI masking by role', () => {
  it('AC-008-1: a billing clerk list is masked (phone last 4, no DOB/address/notes) (TC-PAT-038)', async () => {
    await Register(kit, { privacyNoticeAck: { documentVersion: 'v1', method: 'in_person' } });
    const response = await As(kit, 'billing_clerk').get('/patients');
    const row = response.body.data[0];
    expect(row).toMatchObject({
      view: 'masked',
      firstName: 'Amelia',
      phone: '***-***-0142',
      email: 'a***@e***.com',
      ageBand: '18-39',
    });
    for (const hidden of [
      'birthDate',
      'age',
      'address',
      'city',
      'postalCode',
      'emergencyContact',
      'notes',
      'bloodGroup',
    ]) {
      expect(row).not.toHaveProperty(hidden);
    }
  });

  it('AC-008-3: hidden values are absent from the raw response body, not merely hidden', async () => {
    await Register(kit);
    const response = await As(kit, 'pharmacist').get('/patients');
    for (const secret of [
      '1990-05-17',
      '1 Example Street',
      'synthetic note',
      'Pat Anderson',
      '555-0142',
      'amelia.anderson',
    ]) {
      expect(response.text).not.toContain(secret);
    }
  });

  it('AC-008-2: doctor/nurse/receptionist see full demographics on open; admin sees masked (TC-PAT-037)', async () => {
    const { id } = await Register(kit);
    for (const role of ['doctor', 'nurse', 'receptionist']) {
      const full = await As(kit, role).get(`/patients/${id}`);
      expect(full.body.data).toMatchObject({
        view: 'full',
        birthDate: '1990-05-17',
        phone: '202-555-0142',
        age: 36,
      });
      expect(full.body.data.emergencyContact).toEqual({ name: 'Pat Anderson', phone: '202-555-0143' });
    }
    const admin = await As(kit, 'admin').get(`/patients/${id}`);
    expect(admin.body.data.view).toBe('masked');
    expect(admin.body.data).not.toHaveProperty('birthDate');
  });

  it('audits masked and full reads distinctly (patient.read view=...) (TC-AUD-002)', async () => {
    const { id } = await Register(kit);
    await As(kit, 'doctor').get(`/patients/${id}`);
    await As(kit, 'billing_clerk').get(`/patients/${id}`);
    const reads = kit.audits.filter((entry) => entry.event.action === 'patient.read');
    expect(reads.map((entry) => entry.event.summary)).toEqual(['view=full;via=api', 'view=masked;via=api']);
    expect(reads[0]?.event).toMatchObject({ userId: 'user-doctor', entityId: id, outcome: 'success' });
    expect(reads.every((entry) => entry.inTransaction)).toBe(true);
  });

  it('flags a missing privacy-notice acknowledgment without blocking work (AC-PAT-007-2)', async () => {
    const { id } = await Register(kit);
    const response = await As(kit, 'doctor').get(`/patients/${id}`);
    expect(response.status).toBe(200);
    expect(response.body.data.privacyNoticeAcknowledged).toBe(false);
  });

  it('returns 404 for unknown ids and 400 for malformed ids', async () => {
    expect((await As(kit, 'doctor').get('/patients/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10')).status).toBe(404);
    expect((await As(kit, 'doctor').get('/patients/not-a-uuid')).status).toBe(400);
  });
});

describe('duplicate-check masking', () => {
  it('returns matches shaped for the caller', async () => {
    await Register(kit);
    const response = await As(kit, 'receptionist')
      .post('/patients/duplicate-check')
      .send({ firstName: 'Amelia', lastName: 'Anderson', birthDate: ValidPatient().birthDate });
    expect(response.body.data[0].patient.view).toBe('full');
    expect(kit.audits.some((entry) => entry.event.action === 'patient.duplicate_check')).toBe(true);
  });
});
