/** Keys whose values must never reach logs (G-06). Matching is case-insensitive on the key name. */
const SENSITIVE_KEY_PATTERN =
  /(password|passphrase|token|cookie|authorization|secret|apikey|api_key|masterkey|privatekey|key$|_enc$|_bidx$|firstname|lastname|birthdate|dob|phone|email|address|ssn|cardnumber|pan$|notes?$|body$|diagnos)/i;

export const REDACTED = '[REDACTED]';

export function IsSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERN.test(key);
}

/** Returns a deep copy where sensitive keys are replaced by [REDACTED]. Handles cycles and Errors. */
export function RedactValue(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (depth > 6) return '[MAX_DEPTH]';
  if (seen.has(value)) return '[CIRCULAR]';
  seen.add(value);

  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  if (Array.isArray(value)) {
    return value.map((item) => RedactValue(item, depth + 1, seen));
  }
  const output: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    output[key] = IsSensitiveKey(key) ? REDACTED : RedactValue(inner, depth + 1, seen);
  }
  return output;
}
