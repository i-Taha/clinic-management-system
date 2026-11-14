import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** Finds the application root (folder with package.json) by walking up from the running script. */
export function ResolveAppRoot(startFile: string = process.argv[1] ?? process.cwd()): string {
  let current = dirname(resolve(startFile));
  for (let depth = 0; depth < 8; depth += 1) {
    if (existsSync(join(current, 'package.json'))) return current;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return process.cwd();
}

export function ReadAppVersion(appRoot: string): string {
  try {
    const parsed = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8')) as { version?: string };
    return parsed.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}
