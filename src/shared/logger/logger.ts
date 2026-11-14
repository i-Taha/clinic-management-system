import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { RedactValue } from './redact';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface LogContext {
  requestId?: string;
  userId?: string;
  [extra: string]: unknown;
}

export interface Logger {
  Debug(message: string, context?: LogContext): void;
  Info(message: string, context?: LogContext): void;
  Warn(message: string, context?: LogContext): void;
  Error(message: string, context?: LogContext): void;
}

export interface LogSettings {
  level: LogLevel;
  logsDir?: string;
  toConsole: boolean;
}

const settings: LogSettings = { level: 'info', toConsole: true };
/** Test hook: captured lines (only filled when captureBuffer is set). */
let captureBuffer: string[] | null = null;

export function ConfigureLogging(next: Partial<LogSettings>): void {
  Object.assign(settings, next);
  if (settings.logsDir) mkdirSync(settings.logsDir, { recursive: true });
}

export function CaptureLogs(buffer: string[] | null): void {
  captureBuffer = buffer;
}

function WriteLine(line: string): void {
  if (captureBuffer) captureBuffer.push(line);
  if (settings.toConsole) process.stdout.write(line + '\n');
  if (settings.logsDir) {
    const day = new Date().toISOString().slice(0, 10);
    try {
      appendFileSync(join(settings.logsDir, `app-${day}.log`), line + '\n');
    } catch {
      // logging must never crash the app
    }
  }
}

/** Structured JSON logger per module with redaction of sensitive keys (G-06). */
export function GetLogger(moduleName: string): Logger {
  const Emit = (level: LogLevel, message: string, context?: LogContext): void => {
    if (LEVEL_ORDER[level] < LEVEL_ORDER[settings.level]) return;
    const record = {
      ts: new Date().toISOString(),
      level,
      module: moduleName,
      message,
      ...(context ? (RedactValue(context) as Record<string, unknown>) : {}),
    };
    WriteLine(JSON.stringify(record));
  };
  return {
    Debug: (message, context) => Emit('debug', message, context),
    Info: (message, context) => Emit('info', message, context),
    Warn: (message, context) => Emit('warn', message, context),
    Error: (message, context) => Emit('error', message, context),
  };
}
