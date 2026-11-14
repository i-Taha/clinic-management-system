import { describe, expect, it } from 'vitest';
import { ImportIcd10Csv, SplitCsvLine } from '../service/icd10-importer';
import { CreateHarness } from './test-harness';

const SOURCE = 'Approved list v1 (example publisher, synthetic test file)';

describe('ICD-10 CSV import path (CQ-021)', () => {
  it('splits quoted cells and escaped quotes', () => {
    expect(SplitCsvLine('A01,"Fever, with ""quotes"""')).toEqual(['A01', 'Fever, with "quotes"']);
  });

  it('inserts new codes, updates existing ones and records the citation', () => {
    const { db } = CreateHarness({ seedIcd10: false });
    const csv = 'code,description\r\nT01,First test entry\nT02,"Second, test entry"\n\nT01,First test entry renamed\n';
    const result = ImportIcd10Csv(db, csv, SOURCE);
    expect(result).toEqual({ inserted: 2, updated: 1, rejected: [] });
    expect(db.prepare("SELECT description, source FROM icd10_codes WHERE code = 'T01'").get()).toEqual({
      description: 'First test entry renamed',
      source: SOURCE,
    });
    expect(db.prepare("SELECT description FROM icd10_codes WHERE code = 'T02'").get()).toEqual({ description: 'Second, test entry' });
  });

  it('re-activates a deactivated code and reports rejected lines without failing the file', () => {
    const { db } = CreateHarness({ seedIcd10: false });
    ImportIcd10Csv(db, 'T01,One', SOURCE);
    db.prepare("UPDATE icd10_codes SET is_active = 0 WHERE code = 'T01'").run();
    const result = ImportIcd10Csv(db, 'T01,One\nBAD CODE,desc\nT03,\n,nothing', SOURCE);
    expect(result.rejected.map((entry) => entry.line)).toEqual([2, 3, 4]);
    expect(db.prepare("SELECT is_active AS a FROM icd10_codes WHERE code = 'T01'").get()).toEqual({ a: 1 });
  });

  it('refuses to import without a source citation (G-12)', () => {
    const { db } = CreateHarness({ seedIcd10: false });
    expect(() => ImportIcd10Csv(db, 'T01,One', ' short ')).toThrow(/citation/);
  });
});
