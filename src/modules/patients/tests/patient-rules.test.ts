import { describe, expect, it } from 'vitest';
import {
  AgeBand,
  AgeOn,
  IsValidEmail,
  MaskEmail,
  MaskPhone,
  NormalizePhone,
  ParseIsoDate,
  ValidateBirthDate,
} from '../validation/patient-rules';

const TODAY = '2026-11-14';

describe('ValidateBirthDate (BR-PAT-03, G-11)', () => {
  it('accepts today (boundary)', () => {
    expect(ValidateBirthDate('2026-11-14', TODAY)).toBeNull();
  });
  it('rejects tomorrow', () => {
    expect(ValidateBirthDate('2026-11-15', TODAY)).toMatch(/future/);
  });
  it('accepts exactly 120 years ago and rejects 121 years ago', () => {
    expect(ValidateBirthDate('1906-11-14', TODAY)).toBeNull();
    expect(ValidateBirthDate('1905-11-14', TODAY)).toMatch(/120/);
  });
  it('accepts age 120 years 364 days (still 120 completed years)', () => {
    expect(ValidateBirthDate('1905-11-15', TODAY)).toBeNull();
  });
  it('rejects impossible calendar dates and wrong formats', () => {
    expect(ValidateBirthDate('2024-02-31', TODAY)).toMatch(/valid date/);
    expect(ValidateBirthDate('17/05/1990', TODAY)).toMatch(/valid date/);
  });
  it('accepts a leap day', () => {
    expect(ParseIsoDate('2024-02-29')).not.toBeNull();
    expect(ParseIsoDate('2023-02-29')).toBeNull();
  });
});

describe('age helpers', () => {
  it('counts completed years', () => {
    expect(AgeOn('2000-11-14', TODAY)).toBe(26);
    expect(AgeOn('2000-11-15', TODAY)).toBe(25);
    expect(AgeOn('2026-11-14', TODAY)).toBe(0);
  });
  it('bands ages at the documented limits', () => {
    expect([
      AgeBand(0),
      AgeBand(17),
      AgeBand(18),
      AgeBand(39),
      AgeBand(40),
      AgeBand(64),
      AgeBand(65),
    ]).toEqual(['0-17', '0-17', '18-39', '18-39', '40-64', '40-64', '65+']);
  });
});

describe('phone and email formats', () => {
  it('normalizes valid 10-digit US numbers in common formats', () => {
    expect(NormalizePhone('(202) 555-0142')).toBe('202-555-0142');
    expect(NormalizePhone('202.555.0142')).toBe('202-555-0142');
    expect(NormalizePhone('+1 202 555 0142')).toBe('202-555-0142');
    expect(NormalizePhone('2025550142')).toBe('202-555-0142');
  });
  it('rejects too short, too long and non-numeric phones', () => {
    expect(NormalizePhone('555-0142')).toBeNull();
    expect(NormalizePhone('202555014255')).toBeNull();
    expect(NormalizePhone('abc-def-ghij')).toBeNull();
    expect(NormalizePhone('')).toBeNull();
  });
  it('validates email shape', () => {
    expect(IsValidEmail('a.b@example.com')).toBe(true);
    for (const bad of ['plain', 'a@b', 'a@@b.com', '@b.com', 'a b@c.com', 'a@b.c', 'a@.com']) {
      expect(IsValidEmail(bad)).toBe(false);
    }
  });
});

describe('masking helpers (security-design 4.3)', () => {
  it('masks phone to the last 4 digits', () => {
    expect(MaskPhone('202-555-0142')).toBe('***-***-0142');
    expect(MaskPhone(null)).toBeNull();
  });
  it('masks email to a***@d***.com', () => {
    expect(MaskEmail('amelia@example.com')).toBe('a***@e***.com');
    expect(MaskEmail('weird')).toBe('***');
    expect(MaskEmail(null)).toBeNull();
  });
});
