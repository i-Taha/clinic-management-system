import { ApiError } from '../../../shared/ui-kit';

/** Server field errors (`{ field: [messages] }`) flattened to one message per field. */
export function ToFieldMessages(cause: unknown): Record<string, string> {
  if (!(cause instanceof ApiError) || !cause.fieldErrors) return {};
  return Object.fromEntries(Object.entries(cause.fieldErrors).map(([key, list]) => [key, list.join(' ')]));
}

export function ToMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

export function FormatDateTime(iso: string): string {
  return new Date(iso).toLocaleString();
}
