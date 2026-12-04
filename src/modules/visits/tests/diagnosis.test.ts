import { beforeEach, describe, expect, it } from 'vitest';
import { Call, DataOf, StartWalkIn } from './api-helpers';
import { ActionsOf, Count, CreateHarness, type Harness } from './test-harness';
import { ICD10_SAMPLE } from '../data/icd10-sample';

let harness: Harness;
let visitId: string;

beforeEach(async () => {
  harness = CreateHarness();
  visitId = await StartWalkIn(harness);
});

interface DiagnosisData {
  id: string;
  icd10Code: string;
  description: string;
  source: string;
  isPrimary: boolean;
  comment: string | null;
}

const Add = (body: object, role = 'doctor') => Call(harness, 'post', `/visits/${visitId}/diagnoses`, role, body);
const List = async () => DataOf<DiagnosisData[]>(await Call(harness, 'get', `/visits/${visitId}/diagnoses`, 'doctor'));

describe('US-VIS-002 ICD-10 local subset', () => {
  it('the sample list is small and clearly labelled as not official (CQ-021)', () => {
    expect(ICD10_SAMPLE.length).toBeLessThanOrEqual(20);
    const rows = harness.db.prepare('SELECT source FROM icd10_codes').all() as Array<{ source: string }>;
    expect(rows.length).toBe(ICD10_SAMPLE.length);
    expect(rows.every((row) => /not an official/i.test(row.source))).toBe(true);
  });

  it('searches by code and by text, case-insensitively, code matches first (TC-VIS-005)', async () => {
    const byCode = DataOf<Array<{ code: string }>>(await Call(harness, 'get', '/icd10?q=i10', 'doctor'));
    expect(byCode.map((entry) => entry.code)).toContain('I10');
    const byText = DataOf<Array<{ code: string; source: string }>>(await Call(harness, 'get', '/icd10?q=hypertension', 'doctor'));
    expect(byText[0]).toMatchObject({ code: 'I10' });
    expect(byText[0]?.source).toContain('SAMPLE');
    expect(DataOf<unknown[]>(await Call(harness, 'get', '/icd10', 'doctor'))).toEqual([]);
  });

  it('treats % and _ in the query literally', async () => {
    expect(DataOf<unknown[]>(await Call(harness, 'get', '/icd10?q=%25', 'doctor'))).toEqual([]);
    expect(DataOf<unknown[]>(await Call(harness, 'get', '/icd10?q=SAMPLE_00', 'doctor'))).toEqual([]);
  });

  it('adds a diagnosis with code, description and an encrypted comment, audited (AC-VIS-002-1)', async () => {
    const response = await Add({ icd10Code: 'J06.9', comment: 'SECRET-COMMENT' });
    expect(response.status).toBe(201);
    expect(DataOf<DiagnosisData>(response)).toMatchObject({ icd10Code: 'J06.9', description: 'Acute upper respiratory infection, unspecified', comment: 'SECRET-COMMENT', isPrimary: false });
    const raw = harness.db.prepare('SELECT comment_enc AS c FROM diagnoses').get() as { c: string };
    expect(raw.c).not.toContain('SECRET');
    expect(ActionsOf(harness)).toContain('diagnosis.added');
    expect(JSON.stringify(harness.audit)).not.toContain('SECRET-COMMENT');
  });

  it('rejects free-text and unknown codes, and inactive codes (TC-VIS-006, BR-VIS-03)', async () => {
    for (const code of ['ZZZ99', 'NOT-A-CODE', "J06.9' OR 1=1 --"]) {
      const response = await Add({ icd10Code: code });
      expect(response.status).toBe(400);
      expect(response.body.error?.fieldErrors?.icd10Code).toEqual(['Select a diagnosis code from the list.']);
    }
    harness.db.prepare("UPDATE icd10_codes SET is_active = 0 WHERE code = 'I10'").run();
    expect((await Add({ icd10Code: 'I10' })).status).toBe(400);
    expect(Count(harness, 'diagnoses')).toBe(0);
  });

  it('rejects a duplicate code on the same visit', async () => {
    await Add({ icd10Code: 'I10' });
    expect((await Add({ icd10Code: 'I10' })).status).toBe(409);
  });

  it('allows exactly one primary: marking another primary demotes the first (AC-VIS-002-3) (TC-VIS-007)', async () => {
    await Add({ icd10Code: 'I10', isPrimary: true });
    const second = await Add({ icd10Code: 'E11.9', isPrimary: true });
    const list = await List();
    expect(list.filter((entry) => entry.isPrimary).map((entry) => entry.icd10Code)).toEqual(['E11.9']);
    const first = list.find((entry) => entry.icd10Code === 'I10') as DiagnosisData;
    const promoted = await Call(harness, 'post', `/visits/${visitId}/diagnoses/${first.id}/primary`, 'doctor');
    expect(promoted.status).toBe(200);
    expect((await List()).filter((entry) => entry.isPrimary).map((entry) => entry.icd10Code)).toEqual(['I10']);
    expect(second.status).toBe(201);
    expect(ActionsOf(harness)).toContain('diagnosis.primary_set');
  });

  it('removes a diagnosis while the visit is open, audited; not after completion', async () => {
    const added = DataOf<DiagnosisData>(await Add({ icd10Code: 'I10', isPrimary: true }));
    const other = DataOf<DiagnosisData>(await Add({ icd10Code: 'J00' }));
    expect((await Call(harness, 'delete', `/visits/${visitId}/diagnoses/${added.id}`, 'doctor')).status).toBe(200);
    expect(await List()).toHaveLength(1);
    expect(ActionsOf(harness)).toContain('diagnosis.removed');
    await Call(harness, 'post', `/visits/${visitId}/complete`, 'doctor');
    expect((await Call(harness, 'delete', `/visits/${visitId}/diagnoses/${other.id}`, 'doctor')).status).toBe(409);
  });

  it('a diagnosis id from another visit is 404', async () => {
    const added = DataOf<DiagnosisData>(await Add({ icd10Code: 'I10' }));
    const second = await Call(harness, 'post', '/visits', 'doctor', { patientId: 'patient-2', doctorId: 'staff-doctor' });
    const secondId = DataOf<{ id: string }>(second).id;
    expect((await Call(harness, 'delete', `/visits/${secondId}/diagnoses/${added.id}`, 'doctor')).status).toBe(404);
    expect((await Call(harness, 'post', `/visits/${secondId}/diagnoses/${added.id}/primary`, 'doctor')).status).toBe(404);
  });

  it('nurses cannot search or write diagnoses but can read them (visits.read)', async () => {
    expect((await Call(harness, 'get', '/icd10?q=I10', 'nurse')).status).toBe(403);
    expect((await Add({ icd10Code: 'I10' }, 'nurse')).status).toBe(403);
    expect((await Call(harness, 'get', `/visits/${visitId}/diagnoses`, 'nurse')).status).toBe(200);
    expect(ActionsOf(harness)).toContain('diagnosis.read');
  });
});
