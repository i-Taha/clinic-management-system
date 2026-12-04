import { describe, expect, it } from 'vitest';
import {
  Authed,
  CreateAuthKit,
  FindUser,
  InsertTestPatient,
  LoginAs,
  type AuthKit,
  type LoggedIn,
} from './helpers/auth-test-kit';

const REASON = 'Unconscious walk-in patient, need allergy list urgently';
const MINUTE_MS = 60_000;

async function Setup(
  enabled: boolean,
): Promise<{ kit: AuthKit; nurse: LoggedIn; admin: LoggedIn; patientId: string }> {
  const kit = await CreateAuthKit({ settings: enabled ? { 'security.breakGlassEnabled': true } : {} });
  const admin = await LoginAs(kit, 'admin');
  const nurse = await LoginAs(kit, 'nurse1');
  const patientId = 'patient-0001';
  InsertTestPatient(kit.db, patientId, FindUser(kit.db, 'admin').id);
  return { kit, nurse, admin, patientId };
}

describe('US-AUT-006 break-glass disabled by default (CQ-018 open)', () => {
  it('refuses to start while the flag is off and audits the denied attempt', async () => {
    const { kit, nurse, patientId } = await Setup(false);
    const response = await Authed(kit, nurse).post('/break-glass').send({ patientId, reason: REASON });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('BREAK_GLASS_DISABLED');
    expect(
      kit.audit.some(
        (entry) => entry.event.action === 'breakglass.denied' && entry.event.outcome === 'denied',
      ),
    ).toBe(true);
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM break_glass_events').get()).toEqual({ n: 0 });
    expect(kit.published.some((item) => item.name === 'BreakGlassStarted')).toBe(false);
  });

  it('treats string "false" and a throwing settings port as disabled', async () => {
    const { kit, nurse, patientId } = await Setup(false);
    kit.settings.set('security.breakGlassEnabled', 'false');
    expect((await Authed(kit, nurse).post('/break-glass').send({ patientId, reason: REASON })).status).toBe(
      403,
    );
    kit.ctx.ports.settings.GetSettingOr = () => {
      throw new Error('settings module down');
    };
    expect((await Authed(kit, nurse).post('/break-glass').send({ patientId, reason: REASON })).status).toBe(
      403,
    );
  });

  it('never exposes a grant in the session while disabled, even if rows exist', async () => {
    const { kit, nurse, patientId } = await Setup(false);
    kit.db
      .prepare(
        'INSERT INTO break_glass_events (id, user_id, patient_id, reason, started_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run('bg1', nurse.userId, patientId, REASON, kit.clock.NowIso());
    expect((await Authed(kit, nurse).get('/auth/me')).body.data.breakGlass).toBeNull();
  });
});

describe('US-AUT-006 break-glass enabled', () => {
  it('grants a 30 minute time-boxed access with reason, audit, event and review item (AC-AUT-006-1) (TC-AUT-025)', async () => {
    const { kit, nurse, admin, patientId } = await Setup(true);
    const response = await Authed(kit, nurse).post('/break-glass').send({ patientId, reason: REASON });
    expect(response.status).toBe(201);
    const { breakGlassId, expiresAt } = response.body.data;
    expect(expiresAt).toBe(new Date(kit.clock.Now().getTime() + 30 * MINUTE_MS).toISOString());
    const audited = kit.audit.find((entry) => entry.event.action === 'breakglass.started');
    expect(audited?.event).toMatchObject({
      breakGlassId,
      reason: REASON,
      entityId: patientId,
      outcome: 'success',
    });
    expect(audited?.hasDb).toBe(true);
    expect(kit.published).toContainEqual({ name: 'BreakGlassStarted', payload: { breakGlassId, patientId } });
    const me = await Authed(kit, nurse).get('/auth/me');
    expect(me.body.data.breakGlass).toEqual({ breakGlassId, patientId, expiresAt });
    const queue = await Authed(kit, admin).get('/break-glass?reviewed=false');
    expect(queue.body.data).toHaveLength(1);
    expect(queue.body.data[0]).toMatchObject({
      userDisplayName: 'Nora Bennett',
      patientId,
      reason: REASON,
      active: true,
    });
  });

  it('rejects an empty or too-short reason (AC-AUT-006-2) and accepts exactly 15 characters (TC-AUT-026)', async () => {
    const { kit, nurse, patientId } = await Setup(true);
    for (const reason of ['', 'x', 'a'.repeat(14)]) {
      const response = await Authed(kit, nurse).post('/break-glass').send({ patientId, reason });
      expect(response.status).toBe(400);
      expect(response.body.error.fieldErrors.reason).toBeDefined();
    }
    expect(
      (
        await Authed(kit, nurse)
          .post('/break-glass')
          .send({ patientId, reason: 'a'.repeat(15) })
      ).status,
    ).toBe(201);
    expect(
      (
        await Authed(kit, nurse)
          .post('/break-glass')
          .send({ patientId, reason: `${' '.repeat(10)}short` })
      ).status,
    ).toBe(400);
  });

  it('denies roles without breakglass.use (AC-AUT-006-3) (TC-AUT-027)', async () => {
    const { kit, patientId } = await Setup(true);
    for (const username of ['reception1', 'billing1', 'admin', 'pharmacist1']) {
      const session = await LoginAs(kit, username);
      expect(
        (await Authed(kit, session).post('/break-glass').send({ patientId, reason: REASON })).status,
      ).toBe(403);
    }
  });

  it('answers 404 for an unknown patient and leaves no event or audit row behind', async () => {
    const { kit, nurse } = await Setup(true);
    const before = kit.audit.length;
    const response = await Authed(kit, nurse)
      .post('/break-glass')
      .send({ patientId: 'missing', reason: REASON });
    expect(response.status).toBe(404);
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM break_glass_events').get()).toEqual({ n: 0 });
    expect(kit.audit.length).toBe(before);
  });

  it('revokes access when the time box ends (AC-AUT-006-4) and honours the configurable window (TC-AUT-035)', async () => {
    const { kit, nurse, patientId } = await Setup(true);
    await Authed(kit, nurse).post('/break-glass').send({ patientId, reason: REASON });
    // keep the idle window open with periodic activity while the 30 minute time box runs
    for (const minutes of [10, 10, 9]) {
      kit.clock.Advance(minutes * MINUTE_MS);
      await Authed(kit, nurse).get('/auth/me');
    }
    expect((await Authed(kit, nurse).get('/auth/me')).body.data.breakGlass).not.toBeNull();
    kit.clock.Advance(2 * MINUTE_MS);
    expect((await Authed(kit, nurse).get('/auth/me')).body.data.breakGlass).toBeNull();
    kit.settings.set('security.breakGlassMinutes', 60);
    expect((await Authed(kit, nurse).get('/auth/me')).body.data.breakGlass).not.toBeNull();
    kit.settings.set('security.breakGlassMinutes', 9999);
    expect((await Authed(kit, nurse).get('/auth/me')).body.data.breakGlass).toBeNull();
  });

  it('ends access on request, only for the owner, once', async () => {
    const { kit, nurse, patientId } = await Setup(true);
    const doctor = await LoginAs(kit, 'doctor1');
    const { breakGlassId } = (
      await Authed(kit, nurse).post('/break-glass').send({ patientId, reason: REASON })
    ).body.data;
    expect((await Authed(kit, doctor).post(`/break-glass/${breakGlassId}/end`).send({})).status).toBe(404);
    expect((await Authed(kit, nurse).post(`/break-glass/${breakGlassId}/end`).send({})).status).toBe(200);
    expect((await Authed(kit, nurse).post(`/break-glass/${breakGlassId}/end`).send({})).status).toBe(409);
    expect((await Authed(kit, nurse).get('/auth/me')).body.data.breakGlass).toBeNull();
    expect(kit.Actions()).toContain('breakglass.ended');
  });

  it('closes a still-open grant when a new one starts', async () => {
    const { kit, nurse, patientId } = await Setup(true);
    InsertTestPatient(kit.db, 'patient-0002', FindUser(kit.db, 'admin').id);
    await Authed(kit, nurse).post('/break-glass').send({ patientId, reason: REASON });
    const second = await Authed(kit, nurse)
      .post('/break-glass')
      .send({ patientId: 'patient-0002', reason: REASON });
    expect(second.status).toBe(201);
    expect((await Authed(kit, nurse).get('/auth/me')).body.data.breakGlass.patientId).toBe('patient-0002');
    expect(
      (
        kit.db.prepare('SELECT COUNT(*) AS n FROM break_glass_events WHERE ended_at IS NULL').get() as {
          n: number;
        }
      ).n,
    ).toBe(1);
  });

  it('lets the Admin review once (justified / not_justified / escalated) and audits it; review works while disabled (TC-AUT-028)', async () => {
    const { kit, nurse, admin, patientId } = await Setup(true);
    const { breakGlassId } = (
      await Authed(kit, nurse).post('/break-glass').send({ patientId, reason: REASON })
    ).body.data;
    kit.settings.set('security.breakGlassEnabled', false);
    const bad = await Authed(kit, admin)
      .post(`/break-glass/${breakGlassId}/review`)
      .send({ outcome: 'maybe' });
    expect(bad.status).toBe(400);
    const reviewed = await Authed(kit, admin)
      .post(`/break-glass/${breakGlassId}/review`)
      .send({ outcome: 'escalated', note: 'Follow up with the nurse manager' });
    expect(reviewed.status).toBe(200);
    expect(reviewed.body.data).toMatchObject({
      reviewOutcome: 'escalated',
      reviewNote: 'Follow up with the nurse manager',
    });
    expect(kit.Actions()).toContain('breakglass.reviewed');
    expect(
      (await Authed(kit, admin).post(`/break-glass/${breakGlassId}/review`).send({ outcome: 'justified' }))
        .status,
    ).toBe(409);
    expect((await Authed(kit, admin).get('/break-glass?reviewed=false')).body.data).toHaveLength(0);
    expect((await Authed(kit, admin).get('/break-glass?reviewed=true')).body.data).toHaveLength(1);
    expect((await Authed(kit, admin).get('/break-glass')).body.meta.total).toBe(1);
    expect(
      (await Authed(kit, admin).post('/break-glass/missing/review').send({ outcome: 'justified' })).status,
    ).toBe(404);
  });

  it('exposes the grant check to other modules through the public checker', async () => {
    const { kit, nurse, patientId } = await Setup(true);
    await Authed(kit, nurse).post('/break-glass').send({ patientId, reason: REASON });
    const { RegisterBreakGlassChecker } = await import('..');
    const checker = RegisterBreakGlassChecker();
    expect(checker.HasActiveGrant(nurse.userId, patientId)).toBe(true);
    expect(checker.HasActiveGrant(nurse.userId, 'other')).toBe(false);
    kit.settings.set('security.breakGlassEnabled', false);
    expect(checker.HasActiveGrant(nurse.userId, patientId)).toBe(false);
  });
});
