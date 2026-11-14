import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CreateHarness, type Harness } from './helpers/harness';

let harness: Harness;
beforeEach(() => {
  harness = CreateHarness();
});
afterEach(() => harness.Cleanup());

const port = () => harness.settingsPort;

describe('US-SET-002 module switches', () => {
  it('lists every module; AUD, AUT and SET are marked core', async () => {
    const res = await harness.Agent().get('/modules');
    expect(res.status).toBe(200);
    const items = res.body.data.items as Array<{ code: string; core: boolean; enabled: boolean }>;
    expect(items).toHaveLength(10);
    expect(
      items
        .filter((item) => item.core)
        .map((item) => item.code)
        .sort(),
    ).toEqual(['AUD', 'AUT', 'SET']);
    expect(items.every((item) => item.enabled)).toBe(true);
  });

  it('disables Inventory: the port reports disabled, an event is published, data stays (AC-SET-002-1)', async () => {
    harness.db.prepare("INSERT INTO counters (name, value) VALUES ('inv-sample', 3)").run();
    const res = await harness.Agent().put('/modules/INV').send({ enabled: false });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ code: 'INV', enabled: false });
    expect(port().GetModuleState('INV')).toBe('disabled');
    expect(port().GetModuleState('PAT')).toBe('enabled');
    expect(harness.published).toContainEqual({
      name: 'ModuleStateChanged',
      payload: { code: 'INV', state: 'disabled' },
    });
    expect(harness.db.prepare("SELECT value FROM counters WHERE name = 'inv-sample'").get()).toEqual({
      value: 3,
    });
    expect(harness.audit.at(-1)).toMatchObject({
      action: 'module.state.change',
      entityId: 'INV',
      outcome: 'success',
    });
  });

  it('enables it again and the code is case-insensitive', async () => {
    await harness.Agent().put('/modules/inv').send({ enabled: false });
    await harness.Agent().put('/modules/INV').send({ enabled: true });
    expect(port().GetModuleState('INV')).toBe('enabled');
    expect(harness.published.filter((event) => event.name === 'ModuleStateChanged')).toHaveLength(2);
  });

  it('does not publish or audit when the state does not change', async () => {
    await harness.Agent().put('/modules/BIL').send({ enabled: true });
    expect(harness.published).toHaveLength(0);
    expect(harness.audit).toHaveLength(0);
  });

  it.each(['AUT', 'AUD', 'SET'])(
    'refuses to disable core module %s (AC-SET-002-2) and audits the denial',
    async (code) => {
      const res = await harness.Agent().put(`/modules/${code}`).send({ enabled: false });
      expect(res.status).toBe(422);
      expect(res.body.error).toMatchObject({
        code: 'BUSINESS_RULE_VIOLATION',
        message: 'This module cannot be disabled.',
      });
      expect(port().GetModuleState(code)).toBe('enabled');
      expect(harness.audit.at(-1)).toMatchObject({ action: 'module.state.change', outcome: 'denied' });
      expect(harness.published).toHaveLength(0);
    },
  );

  it('a stray stored value can never disable a core module through the port', () => {
    harness.db
      .prepare(
        "INSERT INTO settings (key, value, value_type, updated_at) VALUES ('modules.AUT.enabled', 'false', 'boolean', 'x')",
      )
      .run();
    expect(port().GetModuleState('AUT')).toBe('enabled');
  });

  it('rejects unknown modules and malformed bodies', async () => {
    expect((await harness.Agent().put('/modules/XYZ').send({ enabled: false })).status).toBe(400);
    expect((await harness.Agent().put('/modules/INV').send({ enabled: 'no' })).status).toBe(400);
    expect((await harness.Agent().put('/modules/INV').send({ enabled: false, extra: 1 })).status).toBe(400);
  });

  it('the module switch is not changeable through PUT /settings', async () => {
    const res = await harness.Agent().put('/settings').send({ 'modules.INV.enabled': false });
    expect(res.status).toBe(400);
    expect(port().GetModuleState('INV')).toBe('enabled');
  });
});
