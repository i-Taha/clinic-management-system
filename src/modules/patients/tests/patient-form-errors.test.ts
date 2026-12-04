import { describe, expect, it } from 'vitest';
import { EMPTY_VALUES, MergeFieldErrors, MissingRequiredErrors } from '../ui/patient-form-values';

describe('registration form required-field messages (BUG-007)', () => {
  it('reports an empty Phone and Sex in plain language', () => {
    expect(MissingRequiredErrors(EMPTY_VALUES)).toEqual({
      phone: ['Phone is required'],
      sex: ['Sex is required (F, M, X or U)'],
    });
  });

  it('reports a blank (spaces only) Phone but not a filled one', () => {
    expect(MissingRequiredErrors({ ...EMPTY_VALUES, phone: '   ', sex: 'F' }).phone).toEqual(['Phone is required']);
    expect(MissingRequiredErrors({ ...EMPTY_VALUES, phone: '555-123-4567', sex: 'F' })).toEqual({});
  });

  it('merges with the server errors and lets the server message win', () => {
    const merged = MergeFieldErrors(
      { firstName: ['First name is required'], phone: ['Enter a valid 10-digit US phone number'] },
      { phone: ['Phone is required'], sex: ['Sex is required (F, M, X or U)'] },
    );
    expect(merged).toEqual({
      firstName: ['First name is required'],
      phone: ['Enter a valid 10-digit US phone number'],
      sex: ['Sex is required (F, M, X or U)'],
    });
    expect(MergeFieldErrors(undefined, {})).toBeUndefined();
  });
});
