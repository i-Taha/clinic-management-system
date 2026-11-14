import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface RuntimeInfo {
  pid: number;
  port: number;
  url: string;
  startedAt: string;
  version: string;
}

export function WriteRuntimeInfo(dataDir: string, info: RuntimeInfo): void {
  writeFileSync(join(dataDir, 'runtime.json'), JSON.stringify(info, null, 2));
}

export function ReadRuntimeInfo(dataDir: string): RuntimeInfo | null {
  const filePath = join(dataDir, 'runtime.json');
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8')) as RuntimeInfo;
  } catch {
    return null;
  }
}

export function RemoveRuntimeInfo(dataDir: string): void {
  try {
    unlinkSync(join(dataDir, 'runtime.json'));
  } catch {
    // already gone
  }
}
