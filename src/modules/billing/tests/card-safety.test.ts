import { describe, expect, it } from 'vitest';
import { ContainsPanLike, PassesLuhn } from '../service/pan-guard';
import { IsValidToken, SimulatedCardTerminal } from '../service/simulated-card-terminal';

// Published test numbers (payment-provider documentation), not real cards.
const TEST_PAN = '4242424242424242';

describe('PAN guard (G-34, BR-BIL-05)', () => {
  it('passes the Luhn check for the published test number and fails a changed digit', () => {
    expect(PassesLuhn(TEST_PAN)).toBe(true);
    expect(PassesLuhn('4242424242424243')).toBe(false);
  });

  it.each([
    ['plain digits', TEST_PAN],
    ['spaces', '4242 4242 4242 4242'],
    ['dashes', '4242-4242-4242-4242'],
    ['inside text', `paid with card ${TEST_PAN} ok`],
    ['15 digits (amex style test number)', '378282246310005'],
    ['13 digits', '4222222222222'],
    ['19 digits', '6304000000000000000'],
  ])('detects a card-like number: %s', (_label, text) => {
    expect(ContainsPanLike(text)).toBe(true);
  });

  it.each([
    ['ordinary words', 'Service not performed'],
    ['short amount', 'refund 1500 cents'],
    ['12 digits only', '424242424242'],
    ['16 digits failing Luhn', '4242424242424243'],
    ['phone number', '555-0101'],
    ['a 20-digit reference', '12345678901234567890'],
    ['empty', ''],
  ])('allows %s', (_label, text) => {
    expect(ContainsPanLike(text)).toBe(false);
  });
});

describe('SimulatedCardTerminal (SIMULATED, deterministic)', () => {
  const terminal = new SimulatedCardTerminal();

  it('is labelled simulated', () => {
    expect(terminal.isSimulated).toBe(true);
  });

  it('approves SIM-APPROVE tokens and declines SIM-DECLINE tokens', () => {
    expect(terminal.Authorize({ amountCents: 100, token: 'SIM-APPROVE', attemptId: 'a' }).approved).toBe(true);
    expect(terminal.Authorize({ amountCents: 100, token: 'SIM-APPROVE-X1', attemptId: 'a' }).approved).toBe(true);
    const declined = terminal.Authorize({ amountCents: 100, token: 'SIM-DECLINE', attemptId: 'a' });
    expect(declined).toMatchObject({ approved: false, declineReason: expect.any(String) });
  });

  it('declines anything that is not a known token (never approves by accident)', () => {
    expect(terminal.Authorize({ amountCents: 100, token: 'SIM-APPROVEX', attemptId: 'a' }).approved).toBe(false);
    expect(terminal.Authorize({ amountCents: 100, token: TEST_PAN, attemptId: 'a' }).approved).toBe(false);
  });

  it('is deterministic: same input, same reference; reference never contains the token digits of a card', () => {
    const first = terminal.Authorize({ amountCents: 100, token: 'SIM-APPROVE', attemptId: 'a' });
    const second = terminal.Authorize({ amountCents: 100, token: 'SIM-APPROVE', attemptId: 'a' });
    expect(first).toEqual(second);
    expect(first.reference).toMatch(/^SIM-[0-9A-F]{10}$/);
    expect(terminal.Authorize({ amountCents: 100, token: 'SIM-APPROVE', attemptId: 'b' }).reference).not.toBe(first.reference);
  });

  it('validates the token format', () => {
    expect(IsValidToken('SIM-APPROVE')).toBe(true);
    expect(IsValidToken('SIM-DECLINE-NO1')).toBe(true);
    expect(IsValidToken('SIM-DECLINE-')).toBe(false);
    expect(IsValidToken('sim-approve')).toBe(false);
    expect(IsValidToken(TEST_PAN)).toBe(false);
    expect(IsValidToken(`SIM-APPROVE-${'A'.repeat(40)}`)).toBe(false);
  });
});
