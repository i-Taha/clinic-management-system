import { describe, expect, it } from 'vitest';
import { AllergenMatchesDrug, ContainsPhrase, IsSameDrug, NormalizeText } from '../service/text-match';

describe('NormalizeText', () => {
  it('lower-cases, strips accents and punctuation, collapses spaces', () => {
    expect(NormalizeText('  Amoxicilline-500 mg,  CAPSULE ')).toBe('amoxicilline 500 mg capsule');
    expect(NormalizeText('Café')).toBe('cafe');
    expect(NormalizeText('---')).toBe('');
  });
});

describe('ContainsPhrase', () => {
  it('matches whole words only', () => {
    expect(ContainsPhrase('amoxicillin 500 mg', 'amoxicillin')).toBe(true);
    expect(ContainsPhrase('amoxicillin 500 mg', 'cillin')).toBe(false);
    expect(ContainsPhrase('abc', '')).toBe(false);
  });
});

describe('AllergenMatchesDrug (text only, G-12)', () => {
  it('matches a recorded allergen found in the drug name', () => {
    expect(AllergenMatchesDrug('Amoxicillin', 'Amoxicillin 500 mg capsule')).toBe(true);
    expect(AllergenMatchesDrug('amoxicillin', 'SAMPLE Amoxicillin')).toBe(true);
  });
  it('matches when the drug name is contained in a longer allergen text', () => {
    expect(AllergenMatchesDrug('Ibuprofen tablets', 'Ibuprofen')).toBe(true);
  });
  it('does NOT apply drug-class knowledge: penicillin allergy does not flag amoxicillin', () => {
    expect(AllergenMatchesDrug('Penicillin', 'Amoxicillin 500 mg capsule')).toBe(false);
    expect(AllergenMatchesDrug('Sulfa drugs', 'Paracetamol')).toBe(false);
  });
  it('ignores allergens or drugs shorter than 3 characters (boundary 2 vs 3)', () => {
    expect(AllergenMatchesDrug('ab', 'ab tablet')).toBe(false);
    expect(AllergenMatchesDrug('abc', 'abc tablet')).toBe(true);
  });
  it('does not match partial words', () => {
    expect(AllergenMatchesDrug('pen', 'Penicillin')).toBe(false);
    expect(AllergenMatchesDrug('cillin', 'Amoxicillin')).toBe(false);
  });
});

describe('IsSameDrug (BR-RX-06)', () => {
  it('uses the catalogue item id when both lines have one', () => {
    expect(IsSameDrug({ itemId: 'a', drugName: 'X' }, { itemId: 'a', drugName: 'Y' })).toBe(true);
    expect(IsSameDrug({ itemId: 'a', drugName: 'X' }, { itemId: 'b', drugName: 'X' })).toBe(false);
  });
  it('falls back to normalized names when an id is missing', () => {
    expect(IsSameDrug({ itemId: null, drugName: 'Paracetamol 500mg' }, { itemId: 'b', drugName: 'paracetamol 500MG' })).toBe(true);
    expect(IsSameDrug({ drugName: 'A drug' }, { drugName: 'Another drug' })).toBe(false);
    expect(IsSameDrug({ drugName: '---' }, { drugName: '---' })).toBe(false);
  });
});
