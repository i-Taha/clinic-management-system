import { existsSync, readFileSync } from 'node:fs';

/** Parses a minimal KEY=VALUE .env file (comments with #, optional quotes). Never logs values. */
export function ParseEnvText(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) continue;
    const separatorIndex = line.indexOf('=');
    if (separatorIndex <= 0) continue;
    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

/** Reads an env file if it exists; missing file is not an error (defaults apply). */
export function ReadEnvFile(filePath: string): Record<string, string> {
  if (!existsSync(filePath)) return {};
  return ParseEnvText(readFileSync(filePath, 'utf8'));
}
