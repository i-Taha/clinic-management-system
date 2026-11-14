import { describe, expect, it } from 'vitest';
import { BuildBody, GridErrors, NewLine, ValidateLines } from '../ui/editor-logic';

describe('prescription editor client-side checks', () => {
  it('flags missing dose/frequency and invalid duration or quantity per line', () => {
    const line = NewLine('item-1', 'SAMPLE drug');
    const { errors } = ValidateLines([line, { ...line, dose: '1', frequency: 'x', durationDays: '1', quantity: '2' }]);
    expect(Object.keys(errors).sort()).toEqual(['0.dose', '0.durationDays', '0.frequency', '0.quantity']);
  });

  it('accepts duration 1 and rejects 0, negatives, decimals and text (boundary)', () => {
    const base = { ...NewLine('i', 'd'), dose: '1', frequency: 'x', quantity: '1' };
    const check = (days: string) => ValidateLines([{ ...base, durationDays: days }]).errors['0.durationDays'];
    expect(check('1')).toBeUndefined();
    expect(check('0')).toBeDefined();
    expect(check('-1')).toBeDefined();
    expect(check('1.5')).toBeDefined();
    expect(check('abc')).toBeDefined();
  });

  it('builds API inputs with numbers and omits empty instructions', () => {
    const { inputs } = ValidateLines([{ ...NewLine('i', 'd'), dose: ' 1 ', frequency: 'x', durationDays: '5', quantity: '10' }]);
    expect(inputs[0]).toEqual({ itemId: 'i', drugName: 'd', dose: '1', frequency: 'x', durationDays: 5, quantity: 10 });
  });

  it('maps server field keys to grid keys and builds the request body', () => {
    expect(GridErrors({ 'lines.0.dose': 'bad', other: 'x' })).toEqual({ '0.dose': 'bad' });
    expect(BuildBody([], ' note ', 'why')).toEqual({ lines: [], notes: 'note', overrideReason: 'why' });
    expect(BuildBody([], '  ', undefined)).toEqual({ lines: [] });
  });
});
