import { describe, expect, it } from 'vitest';
import { MatchesName, ParseSearchQuery, SortByName } from '../service/search-query';
import type { PatientRecord } from '../types/patient-types';

function Rec(first: string, last: string, mrn: string): PatientRecord {
  return { firstName: first, lastName: last, mrn } as PatientRecord;
}

describe('ParseSearchQuery', () => {
  it('treats empty text as an unfiltered list', () => {
    expect(ParseSearchQuery(undefined)).toEqual({ kind: 'list' });
    expect(ParseSearchQuery('   ')).toEqual({ kind: 'list' });
  });
  it('recognises MRNs (with and without dash, case-insensitive)', () => {
    for (const text of ['MRN-000007', 'mrn7', 'MRN-7']) {
      expect(ParseSearchQuery(text)).toMatchObject({ shape: 'mrn', criteria: { mrn: 'MRN-000007' } });
    }
  });
  it('recognises ISO and US dates of birth', () => {
    expect(ParseSearchQuery('1990-05-17')).toMatchObject({
      shape: 'dob',
      criteria: { birthDate: '1990-05-17' },
    });
    expect(ParseSearchQuery('5/7/1990')).toMatchObject({
      shape: 'dob',
      criteria: { birthDate: '1990-05-07' },
    });
  });
  it('recognises phones and rejects incomplete numbers', () => {
    expect(ParseSearchQuery('(202) 555-0142')).toMatchObject({
      shape: 'phone',
      criteria: { phone: '2025550142' },
    });
    expect(ParseSearchQuery('555-01')).toMatchObject({ kind: 'invalid' });
  });
  it('enforces the 3-character minimum for single-token names (boundary)', () => {
    expect(ParseSearchQuery('An')).toMatchObject({ kind: 'invalid' });
    expect(ParseSearchQuery('And')).toMatchObject({ kind: 'search', shape: 'name' });
  });
  it('supports "first last", "last first" and "last, first"', () => {
    const two = ParseSearchQuery('amelia and');
    expect(two).toMatchObject({ kind: 'search' });
    const comma = ParseSearchQuery('Anderson, Amelia');
    expect(comma).toMatchObject({
      criteria: { alternatives: [{ lastPrefix: 'anderson', first: 'amelia' }] },
    });
  });
  it('treats SQL metacharacters as plain text (AC-PAT-002-4)', () => {
    const parsed = ParseSearchQuery("'; DROP TABLE patients; --");
    expect(parsed.kind).toBe('search');
  });
});

describe('MatchesName / SortByName', () => {
  it('post-filters the prefix bucket by full prefix and exact first name', () => {
    const record = Rec('Amelia', 'Anderson', 'MRN-000001');
    expect(MatchesName(record, [{ lastPrefix: 'anders' }])).toBe(true);
    expect(MatchesName(record, [{ lastPrefix: 'andrews' }])).toBe(false);
    expect(MatchesName(record, [{ first: 'amelia' }])).toBe(true);
    expect(MatchesName(record, [{ first: 'amel' }])).toBe(false);
    expect(MatchesName(record, [{ first: 'amelia', lastPrefix: 'and' }])).toBe(true);
  });
  it('sorts by last name, first name, then MRN', () => {
    const sorted = SortByName([
      Rec('Zed', 'Bennett', 'MRN-000003'),
      Rec('Amelia', 'Bennett', 'MRN-000002'),
      Rec('Liam', 'Anderson', 'MRN-000001'),
    ]);
    expect(sorted.map((r) => r.mrn)).toEqual(['MRN-000001', 'MRN-000002', 'MRN-000003']);
  });
});
