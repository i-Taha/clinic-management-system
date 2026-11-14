import { ApiError } from '../../../shared/ui-kit';

/** Server field errors (`{ field: [messages] }`) flattened to one message per field; `rename` maps API names to form names. */
export function ToFieldMessages(cause: unknown, rename: Record<string, string> = {}): Record<string, string> {
  if (!(cause instanceof ApiError) || !cause.fieldErrors) return {};
  return Object.fromEntries(Object.entries(cause.fieldErrors).map(([key, list]) => [rename[key] ?? key, list.join(' ')]));
}

export function ToMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

/** Whole number from a text box; NaN for blank or non-numeric text. */
export function ToWholeNumber(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text);
}
