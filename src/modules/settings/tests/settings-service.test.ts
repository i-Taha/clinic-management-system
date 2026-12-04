import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AuditPort } from '../../../shared/contracts';
import { CreateHarness, type Harness } from './helpers/harness';

let harness: Harness;
beforeEach(() => {
  harness = CreateHarness();
});
afterEach(() => harness.Cleanup());

const settingsPort = () => harness.settingsPort;

describe('US-SET-001 typed settings: defaults and reading through the port', () => {
  it('returns neutral defaults: tax 0 bp (CQ-019 open), USD, 15-minute slots, 10-year retention', () => {
    const port = settingsPort();
    expect(port.GetSetting('billing.taxRateBp')).toBe(0);
    expect(port.GetSetting('billing.currency')).toBe('USD');
    expect(port.GetSetting('appointments.defaultSlotMinutes')).toBe(15);
    expect(port.GetSetting('retention.yearsAfterLastEncounter')).toBe(10);
    expect(port.GetSetting('security.passwordMinLength')).toBe(12);
  });

  it('GetSettingOr falls back for unknown keys and for a type mismatch', () => {
    const port = settingsPort();
    expect(port.GetSettingOr('does.not.exist', 7)).toBe(7);
    expect(port.GetSettingOr('appointments.defaultSlotMinutes', 'text')).toBe('text');
    expect(port.GetSettingOr('appointments.defaultSlotMinutes', 99)).toBe(15);
  });

  it('GetSetting returns null for an unknown key; JSON settings come back as a JSON string', () => {
    const port = settingsPort();
    expect(port.GetSetting('nope')).toBeNull();
    const hours = JSON.parse(String(port.GetSetting('clinic.workingHours'))) as Record<string, unknown>;
    expect(hours.sat).toBeNull();
    expect(hours.mon).toEqual({ open: '08:00', close: '17:00' });
  });

  it('an unreadable stored value falls back to the default instead of crashing', () => {
    harness.db
      .prepare(
        "INSERT INTO settings (key, value, value_type, updated_at) VALUES ('appointments.defaultSlotMinutes', 'abc', 'integer', 'x')",
      )
      .run();
    expect(settingsPort().GetSetting('appointments.defaultSlotMinutes')).toBe(15);
  });
});

describe('US-SET-001 updating settings (AC-SET-001-1, -2)', () => {
  it('saves valid settings, takes effect at once and audits the changed keys with old and new values', async () => {
    const res = await harness
      .Agent()
      .put('/settings')
      .send({ 'appointments.defaultSlotMinutes': 20, 'clinic.name': '  Riverside Clinic  ' });
    expect(res.status).toBe(200);
    expect(res.body.data.values['appointments.defaultSlotMinutes']).toBe(20);
    expect(res.body.data.values['clinic.name']).toBe('Riverside Clinic');
    expect(settingsPort().GetSetting('appointments.defaultSlotMinutes')).toBe(20);

    const event = harness.audit.find((entry) => entry.action === 'settings.update');
    expect(event).toMatchObject({ outcome: 'success', userId: 'user-admin-0001', entityType: 'settings' });
    expect(event?.summary).toContain('appointments.defaultSlotMinutes: 15 -> 20');
    expect(event?.summary).toContain('clinic.name: My Clinic -> Riverside Clinic');
  });

  it('persists to the settings table with the actor', async () => {
    await harness.Agent().put('/settings').send({ 'billing.maxDiscountPercent': 25 });
    const row = harness.db
      .prepare(
        "SELECT value, value_type AS valueType, updated_by AS updatedBy FROM settings WHERE key = 'billing.maxDiscountPercent'",
      )
      .get();
    expect(row).toEqual({ value: '25', valueType: 'integer', updatedBy: 'user-admin-0001' });
  });

  it('rejects slot length 0 with a field error and writes nothing', async () => {
    const res = await harness.Agent().put('/settings').send({ 'appointments.defaultSlotMinutes': 0 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.fieldErrors['appointments.defaultSlotMinutes']).toBeDefined();
    expect(harness.audit.filter((entry) => entry.action === 'settings.update')).toHaveLength(0);
  });

  it('is all-or-nothing: one invalid value stops the valid ones from being saved', async () => {
    const res = await harness
      .Agent()
      .put('/settings')
      .send({ 'clinic.name': 'Should Not Save', 'appointments.defaultSlotMinutes': 0 });
    expect(res.status).toBe(400);
    expect(settingsPort().GetSetting('clinic.name')).toBe('My Clinic');
  });

  it('rejects unknown keys and the module switch keys (managed only by the Modules endpoint)', async () => {
    const res = await harness.Agent().put('/settings').send({ 'modules.PAT.enabled': false, 'made.up': 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.fieldErrors['modules.PAT.enabled']).toEqual(['unknown setting']);
    expect(res.body.error.fieldErrors['made.up']).toEqual(['unknown setting']);
  });

  it('rejects an empty body and wrong types (strings are not coerced)', async () => {
    expect((await harness.Agent().put('/settings').send({})).status).toBe(400);
    const res = await harness.Agent().put('/settings').send({ 'appointments.defaultSlotMinutes': '20' });
    expect(res.status).toBe(400);
  });

  it('does not write an audit row when nothing changed', async () => {
    const res = await harness.Agent().put('/settings').send({ 'billing.currency': 'USD' });
    expect(res.status).toBe(200);
    expect(harness.audit).toHaveLength(0);
  });

  it('rolls the change back when the audit write fails (audit is in the same transaction)', async () => {
    harness.Cleanup();
    const failing: AuditPort = {
      Record: () => {
        throw new Error('audit down');
      },
    };
    harness = CreateHarness({ audit: failing });
    const res = await harness.Agent().put('/settings').send({ 'clinic.name': 'Changed' });
    expect(res.status).toBe(500);
    expect(settingsPort().GetSetting('clinic.name')).toBe('My Clinic');
    expect(harness.db.prepare('SELECT COUNT(*) AS n FROM settings').get()).toEqual({ n: 0 });
  });

  it('GET /settings lists every setting with default, group and notes (CQ-019 note on tax)', async () => {
    const res = await harness.Agent().get('/settings');
    expect(res.status).toBe(200);
    const tax = res.body.data.items.find((item: { key: string }) => item.key === 'billing.taxRateBp');
    expect(tax).toMatchObject({ value: 0, defaultValue: 0, isDefault: true, valueType: 'integer' });
    expect(tax.note).toContain('CQ-019');
  });
});

describe('US-SET-001 boundaries', () => {
  const cases: Array<[string, unknown, boolean]> = [
    ['billing.taxRateBp', -1, false],
    ['billing.taxRateBp', 0, true],
    ['billing.taxRateBp', 825, true],
    ['billing.taxRateBp', 10000, true],
    ['billing.taxRateBp', 10001, false],
    ['billing.taxRateBp', 8.25, false],
    ['billing.maxDiscountPercent', 101, false],
    ['billing.maxDiscountPercent', 0, true],
    ['billing.currency', 'EUR', false],
    ['appointments.defaultSlotMinutes', 4, false],
    ['appointments.defaultSlotMinutes', 5, true],
    ['appointments.defaultSlotMinutes', 120, true],
    ['appointments.defaultSlotMinutes', 121, false],
    ['security.sessionTimeoutMinutes', 0, false],
    ['security.sessionTimeoutMinutes', 240, true],
    ['security.maxLoginAttempts', 2, false],
    ['security.passwordMinLength', 7, false],
    ['security.passwordMinLength', 8, true],
    ['security.pbkdf2Iterations', 599999, false],
    ['security.pbkdf2Iterations', 600000, true],
    ['clinic.name', '', false],
    ['clinic.name', 'x'.repeat(121), false],
    ['clinic.phone', 'x'.repeat(41), false],
    ['security.forcePasswordChangeOnFirstLogin', 'yes', false],
    ['security.forcePasswordChangeOnFirstLogin', true, true],
  ];
  it.each(cases)('%s = %j -> accepted: %s (TC-SET-002)', async (key, value, accepted) => {
    const res = await harness
      .Agent()
      .put('/settings')
      .send({ [key]: value });
    expect(res.status).toBe(accepted ? 200 : 400);
  });

  it('validates working hours: HH:MM, closing after opening, null = closed', async () => {
    const good = {
      mon: { open: '09:00', close: '12:30' },
      tue: null,
      wed: null,
      thu: null,
      fri: null,
      sat: null,
      sun: null,
    };
    expect((await harness.Agent().put('/settings').send({ 'clinic.workingHours': good })).status).toBe(200);
    const backwards = { ...good, mon: { open: '18:00', close: '09:00' } };
    expect((await harness.Agent().put('/settings').send({ 'clinic.workingHours': backwards })).status).toBe(
      400,
    );
    const badFormat = { ...good, mon: { open: '9am', close: '5pm' } };
    expect((await harness.Agent().put('/settings').send({ 'clinic.workingHours': badFormat })).status).toBe(
      400,
    );
    const missingDay = { mon: null };
    expect((await harness.Agent().put('/settings').send({ 'clinic.workingHours': missingDay })).status).toBe(
      400,
    );
  });

  it('vitals ranges stay empty by default (CQ-020) and reject min > max', async () => {
    expect(settingsPort().GetSetting('vitals.ranges')).toBe('{}');
    const bad = { 'vitals.ranges': { heartRate: { min: 200, max: 10 } } };
    expect((await harness.Agent().put('/settings').send(bad)).status).toBe(400);
    const good = { 'vitals.ranges': { heartRate: { min: 10, max: 200 } } };
    expect((await harness.Agent().put('/settings').send(good)).status).toBe(200);
  });
});

describe('US-SET-006 retention settings (AC-SET-006-1, -2)', () => {
  it('accepts the 6-year minimum and above, audits the change, rejects 5 years', async () => {
    expect(
      (await harness.Agent().put('/settings').send({ 'retention.yearsAfterLastEncounter': 5 })).status,
    ).toBe(400);
    expect((await harness.Agent().put('/settings').send({ 'retention.auditLogYears': 5 })).status).toBe(400);
    const ok = await harness.Agent().put('/settings').send({ 'retention.yearsAfterLastEncounter': 6 });
    expect(ok.status).toBe(200);
    expect(settingsPort().GetSetting('retention.yearsAfterLastEncounter')).toBe(6);
    expect(harness.audit.at(-1)?.summary).toContain('retention.yearsAfterLastEncounter: 10 -> 6');
  });
});
