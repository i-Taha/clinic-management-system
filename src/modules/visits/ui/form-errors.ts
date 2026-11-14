import { ApiError } from '../../../shared/ui-kit/api-client';

/** Server field errors (`{ field: [messages] }`) flattened to one message per field. */
export function ToFieldMessages(cause: unknown): Record<string, string> {
  if (!(cause instanceof ApiError) || !cause.fieldErrors) return {};
  return Object.fromEntries(Object.entries(cause.fieldErrors).map(([key, list]) => [key, list.join(' ')]));
}

/**
 * Message for a failed call. When the server names the fields to fix, they are appended to the summary
 * (the texts are fixed server strings, never record values, so no PHI is shown or logged).
 */
export function ToMessage(cause: unknown, fallback: string): string {
  if (!(cause instanceof Error)) return fallback;
  const details = Object.values(ToFieldMessages(cause)).filter((text) => text.length > 0);
  return details.length > 0 ? `${cause.message}: ${details.join(' ')}` : cause.message;
}

export function FormatDateTime(iso: string): string {
  return new Date(iso).toLocaleString();
}
