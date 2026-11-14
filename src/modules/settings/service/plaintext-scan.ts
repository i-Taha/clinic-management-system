import { existsSync, readFileSync } from 'node:fs';

export interface PlaintextFinding {
  file: string;
  canary: string;
  encoding: 'utf8' | 'utf16le';
}

/**
 * Test/QA helper (US-SET-005, TC-SET-013, TC-SEC encryption-at-rest): scans the RAW bytes of a database file
 * (and its `-wal` / `-shm` side files) for plaintext canaries taken from PHI columns, such as a synthetic
 * patient surname. An empty result means no canary is readable in the file. Also usable on backup files.
 */
export function ScanFileForCanaries(filePath: string, canaries: readonly string[]): PlaintextFinding[] {
  const targets = [filePath, `${filePath}-wal`, `${filePath}-shm`].filter((path) => existsSync(path));
  const findings: PlaintextFinding[] = [];
  for (const file of targets) {
    const bytes = readFileSync(file);
    for (const canary of canaries) {
      if (canary.length === 0) continue;
      if (bytes.includes(Buffer.from(canary, 'utf8'))) findings.push({ file, canary, encoding: 'utf8' });
      if (bytes.includes(Buffer.from(canary, 'utf16le')))
        findings.push({ file, canary, encoding: 'utf16le' });
    }
  }
  return findings;
}
