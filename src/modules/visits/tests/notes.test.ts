import { beforeEach, describe, expect, it } from 'vitest';
import { Call, DataOf, StartWalkIn } from './api-helpers';
import { ActionsOf, Count, CreateHarness, type Harness } from './test-harness';
import { ComputeNoteMac, VerifyNoteMac } from '../service/note-mac';

let harness: Harness;
let visitId: string;

interface NoteData {
  id: string;
  body: string;
  status: string;
  signedBy: string | null;
  signedAt: string | null;
  integrityOk: boolean | null;
  addendumCount: number;
}

beforeEach(async () => {
  harness = CreateHarness();
  visitId = await StartWalkIn(harness);
});

async function DraftNote(body = 'SECRET-NOTE-BODY', role = 'doctor'): Promise<NoteData> {
  const response = await Call(harness, 'post', `/visits/${visitId}/notes`, role, { noteType: 'soap', body });
  expect(response.status).toBe(201);
  return DataOf<NoteData>(response);
}

async function WithChiefComplaint(): Promise<void> {
  await Call(harness, 'patch', `/visits/${visitId}`, 'doctor', { chiefComplaint: 'Cough' });
}

async function SignedNote(): Promise<NoteData> {
  const note = await DraftNote();
  await WithChiefComplaint();
  const signed = await Call(harness, 'post', `/notes/${note.id}/sign`, 'doctor');
  expect(signed.status).toBe(200);
  return DataOf<NoteData>(signed);
}

describe('US-VIS-003 draft notes', () => {
  it('doctor creates and re-saves a draft; every save is audited; body is encrypted (TC-VIS-008, G-02)', async () => {
    const note = await DraftNote();
    expect(note).toMatchObject({ status: 'draft', integrityOk: null });
    const saved = await Call(harness, 'patch', `/notes/${note.id}`, 'doctor', { body: 'SECRET-NOTE-BODY v2' });
    expect(saved.status).toBe(200);
    expect(DataOf<NoteData>(saved).body).toBe('SECRET-NOTE-BODY v2');
    expect(ActionsOf(harness).filter((action) => action === 'note.draft_saved')).toHaveLength(2);
    const raw = harness.db.prepare('SELECT body_enc AS b FROM clinical_notes WHERE id = ?').get(note.id) as { b: string };
    expect(raw.b).not.toContain('SECRET');
    expect(harness.cipher.Decrypt(raw.b, `clinical_notes.body_enc.${note.id}`)).toBe('SECRET-NOTE-BODY v2');
    expect(JSON.stringify(harness.audit)).not.toContain('SECRET-NOTE-BODY');
  });

  it('enforces the maximum length (10000 accepted, 10001 rejected) and rejects blank bodies (TC-VIS-010)', async () => {
    const post = (body: string) => Call(harness, 'post', `/visits/${visitId}/notes`, 'doctor', { body });
    expect((await post('x'.repeat(10_000))).status).toBe(201);
    expect((await post('x'.repeat(10_001))).status).toBe(400);
    expect((await post('   ')).status).toBe(400);
    expect((await Call(harness, 'post', `/visits/${visitId}/notes`, 'doctor', { body: 'a', noteType: 'xray' })).status).toBe(400);
  });

  it('only doctors write notes: nurse, receptionist, billing and pharmacist get 403 (TC-VIS-009) (TC-VIS-019)', async () => {
    for (const role of ['nurse', 'receptionist', 'billing', 'pharmacist']) {
      expect((await Call(harness, 'post', `/visits/${visitId}/notes`, role, { body: 'x' })).status).toBe(403);
    }
    expect(Count(harness, 'clinical_notes')).toBe(0);
  });

  it('only the authoring doctor edits a draft; a draft cannot be created on a completed visit', async () => {
    const note = await DraftNote();
    expect((await Call(harness, 'patch', `/notes/${note.id}`, 'doctor2', { body: 'hijack' })).status).toBe(403);
    // F-06: the wrong-author attempt is audited as a denial (IDs only, no note content)
    expect(harness.audit.at(-1)).toMatchObject({ action: 'note.edit_denied', outcome: 'denied', entityId: note.id });
    expect(JSON.stringify(harness.audit.at(-1))).not.toContain('hijack');
    harness.db.prepare("UPDATE visits SET status = 'completed', ended_at = started_at").run();
    expect((await Call(harness, 'post', `/visits/${visitId}/notes`, 'doctor', { body: 'late' })).status).toBe(409);
    expect((await Call(harness, 'patch', '/notes/nope', 'doctor', { body: 'x' })).status).toBe(404);
  });
});

describe('US-VIS-004 sign and lock', () => {
  it('signing stores the HMAC of the body, signer and time, emits NoteSigned and audits (TC-VIS-011)', async () => {
    const signed = await SignedNote();
    expect(signed).toMatchObject({ status: 'signed', signedBy: 'user-doctor', signedAt: '2026-11-14T09:00:00.000Z', integrityOk: true });
    const raw = harness.db.prepare('SELECT content_mac AS m FROM clinical_notes WHERE id = ?').get(signed.id) as { m: string };
    expect(raw.m).toBe(ComputeNoteMac(harness.noteMacKey, 'SECRET-NOTE-BODY'));
    expect(raw.m).toMatch(/^[0-9a-f]{64}$/);
    expect(harness.events).toContainEqual({ name: 'NoteSigned', payload: { noteId: signed.id, visitId } });
    expect(ActionsOf(harness)).toContain('note.signed');
  });

  it('a missing chief complaint blocks signing and names the field (AC-VIS-003-3) (TC-VIS-020)', async () => {
    const note = await DraftNote();
    const response = await Call(harness, 'post', `/notes/${note.id}/sign`, 'doctor');
    expect(response.status).toBe(400);
    expect(response.body.error?.fieldErrors?.chiefComplaint).toBeDefined();
    expect(harness.db.prepare("SELECT COUNT(*) AS n FROM clinical_notes WHERE status = 'signed'").get()).toEqual({ n: 0 });
  });

  it('a different doctor cannot sign (TC-VIS-011/AC-VIS-004-2); nurse and others get 403 (TC-VIS-013) (TC-VIS-021)', async () => {
    const note = await DraftNote();
    await WithChiefComplaint();
    expect((await Call(harness, 'post', `/notes/${note.id}/sign`, 'doctor2')).status).toBe(403);
    expect(harness.audit.at(-1)).toMatchObject({ action: 'note.sign_denied', outcome: 'denied', entityId: note.id });
    for (const role of ['nurse', 'receptionist', 'pharmacist']) {
      expect((await Call(harness, 'post', `/notes/${note.id}/sign`, role)).status).toBe(403);
    }
    expect(harness.events.filter((event) => event.name === 'NoteSigned')).toHaveLength(0);
  });

  it('a signed note answers 409 NOTE_LOCKED on update and on a second sign; text unchanged (TC-VIS-012, G-08)', async () => {
    const signed = await SignedNote();
    const edit = await Call(harness, 'patch', `/notes/${signed.id}`, 'doctor', { body: 'tampered' });
    expect(edit.status).toBe(409);
    expect(edit.body.error?.code).toBe('NOTE_LOCKED');
    expect((await Call(harness, 'post', `/notes/${signed.id}/sign`, 'doctor')).body.error?.code).toBe('NOTE_LOCKED');
    const after = DataOf<{ notes: NoteData[] }>(await Call(harness, 'get', `/visits/${visitId}`, 'doctor')).notes[0];
    expect(after?.body).toBe('SECRET-NOTE-BODY');
  });

  it('the database itself refuses to change or delete a signed note (trigger), and never deletes a draft', async () => {
    const signed = await SignedNote();
    expect(() => harness.db.prepare("UPDATE clinical_notes SET status = 'draft' WHERE id = ?").run(signed.id)).toThrow(/immutable|CHECK/);
    expect(() => harness.db.prepare('UPDATE clinical_notes SET body_enc = ? WHERE id = ?').run('x', signed.id)).toThrow(/immutable/);
    expect(() => harness.db.prepare('DELETE FROM clinical_notes WHERE id = ?').run(signed.id)).toThrow(/cannot be deleted/);
    const draft = await DraftNote('another');
    expect(() => harness.db.prepare('DELETE FROM clinical_notes WHERE id = ?').run(draft.id)).toThrow(/cannot be deleted/);
  });

  it('tampering with a signed body outside the service is detected through the MAC (integrityOk=false)', async () => {
    const signed = await SignedNote();
    harness.db.exec('DROP TRIGGER trg_notes_signed_immutable');
    const forged = harness.cipher.Encrypt('forged body', `clinical_notes.body_enc.${signed.id}`);
    harness.db.prepare('UPDATE clinical_notes SET body_enc = ? WHERE id = ?').run(forged, signed.id);
    const note = DataOf<{ notes: NoteData[] }>(await Call(harness, 'get', `/visits/${visitId}`, 'doctor')).notes[0];
    expect(note?.integrityOk).toBe(false);
  });

  it('the MAC helpers are deterministic, key dependent and tolerate garbage', () => {
    const key = Buffer.alloc(32, 1);
    expect(ComputeNoteMac(key, 'a')).toBe(ComputeNoteMac(key, 'a'));
    expect(ComputeNoteMac(key, 'a')).not.toBe(ComputeNoteMac(Buffer.alloc(32, 2), 'a'));
    expect(VerifyNoteMac(key, 'a', ComputeNoteMac(key, 'a'))).toBe(true);
    expect(VerifyNoteMac(key, 'a', ComputeNoteMac(key, 'b'))).toBe(false);
    expect(VerifyNoteMac(key, 'a', null)).toBe(false);
    expect(VerifyNoteMac(key, 'a', 'abc')).toBe(false);
  });

  it('a note can still be signed after the visit is completed', async () => {
    const note = await DraftNote();
    await WithChiefComplaint();
    await Call(harness, 'post', `/visits/${visitId}/diagnoses`, 'doctor', { icd10Code: 'I10' });
    await Call(harness, 'post', `/visits/${visitId}/complete`, 'doctor');
    expect((await Call(harness, 'post', `/notes/${note.id}/sign`, 'doctor')).status).toBe(200);
  });
});

describe('US-VIS-005 addenda', () => {
  const Addendum = (noteId: string, body: object, role = 'doctor') => Call(harness, 'post', `/notes/${noteId}/addenda`, role, body);

  it('adds a dated addendum with author; the original note is unchanged (TC-VIS-014)', async () => {
    const signed = await SignedNote();
    const response = await Addendum(signed.id, { body: 'Patient called: improving', reason: 'Follow-up call' });
    expect(response.status).toBe(201);
    expect(DataOf<{ authorName: string; createdAt: string; body: string }>(response)).toMatchObject({
      authorName: 'Dr One',
      createdAt: '2026-11-14T09:00:00.000Z',
      body: 'Patient called: improving',
    });
    const list = DataOf<Array<{ reason: string }>>(await Call(harness, 'get', `/notes/${signed.id}/addenda`, 'nurse'));
    expect(list).toHaveLength(1);
    const note = DataOf<{ notes: NoteData[] }>(await Call(harness, 'get', `/visits/${visitId}`, 'doctor')).notes[0];
    expect(note).toMatchObject({ body: 'SECRET-NOTE-BODY', integrityOk: true, addendumCount: 1 });
    expect(ActionsOf(harness)).toEqual(expect.arrayContaining(['note.addendum_added', 'note.addenda.read']));
    const raw = harness.db.prepare('SELECT body_enc AS b FROM note_addenda').get() as { b: string };
    expect(raw.b).not.toContain('Patient called');
  });

  it('rejects an empty addendum or reason (TC-VIS-014 negative) (TC-VIS-022)', async () => {
    const signed = await SignedNote();
    expect((await Addendum(signed.id, { body: '', reason: 'r' })).status).toBe(400);
    expect((await Addendum(signed.id, { body: '  ', reason: 'r' })).status).toBe(400);
    expect((await Addendum(signed.id, { body: 'x', reason: '' })).body.error?.fieldErrors?.reason).toBeDefined();
    expect(Count(harness, 'note_addenda')).toBe(0);
  });

  it('rejects an addendum on an unsigned note with the documented message (TC-VIS-015)', async () => {
    const draft = await DraftNote();
    const response = await Addendum(draft.id, { body: 'x', reason: 'y' });
    expect(response.status).toBe(409);
    expect(response.body.error?.message).toBe('Addenda can only be added to signed notes.');
  });

  it('only doctors with notes.addendum may add; addenda cannot be changed or deleted (TC-VIS-016)', async () => {
    const signed = await SignedNote();
    expect((await Addendum(signed.id, { body: 'x', reason: 'y' }, 'nurse')).status).toBe(403);
    await Addendum(signed.id, { body: 'x', reason: 'y' }, 'doctor2');
    expect(() => harness.db.prepare("UPDATE note_addenda SET reason = 'z'").run()).toThrow(/immutable/);
    expect(() => harness.db.prepare('DELETE FROM note_addenda').run()).toThrow(/cannot be deleted/);
    expect((await Addendum('nope', { body: 'x', reason: 'y' })).status).toBe(404);
  });
});
