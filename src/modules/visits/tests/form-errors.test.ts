import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../shared/ui-kit/api-client';
import { ToMessage } from '../ui/form-errors';

describe('ToMessage (BUG-006)', () => {
  it('appends the field messages so the missing field is named', () => {
    const cause = new ApiError(422, 'VALIDATION_ERROR', 'The visit is incomplete', {
      chiefComplaint: ['Chief complaint is required before a note can be signed.'],
    });
    expect(ToMessage(cause, 'Could not sign the note')).toBe(
      'The visit is incomplete: Chief complaint is required before a note can be signed.',
    );
  });

  it('joins several fields and falls back to the plain message or the fallback', () => {
    const many = new ApiError(422, 'VALIDATION_ERROR', 'Invalid', { a: ['A is required.'], b: ['B is too long.'] });
    expect(ToMessage(many, 'x')).toBe('Invalid: A is required. B is too long.');
    expect(ToMessage(new ApiError(500, 'X', 'Server error'), 'x')).toBe('Server error');
    expect(ToMessage('boom', 'Could not sign the note')).toBe('Could not sign the note');
  });
});
