import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dataSchema, type EnvironmentData, type TestData, type UserData, type UserKey } from './data-schema';

const DEFAULT_DATA_FILE = resolve(__dirname, '..', '..', 'testdata', 'data.json');

export class TestDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TestDataError';
  }
}

/** Loads and validates testdata/data.json once; fails fast with the failing JSON path. */
export class DataProvider {
  private static instance: DataProvider | undefined;
  private readonly data: TestData;

  private constructor(filePath: string) {
    let raw: string;
    try {
      raw = readFileSync(filePath, 'utf8');
    } catch (error) {
      throw new TestDataError(`Cannot read test data file ${filePath}: ${String(error)}`);
    }
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch (error) {
      throw new TestDataError(`Test data file ${filePath} is not valid JSON: ${String(error)}`);
    }
    const result = dataSchema.safeParse(parsedJson);
    if (!result.success) {
      const details = result.error.issues.map((issue) => `  ${issue.path.join('.') || '(root)'}: ${issue.message}`);
      throw new TestDataError(`Test data validation failed for ${filePath}:\n${details.join('\n')}`);
    }
    this.data = result.data;
  }

  static Instance(filePath: string = DEFAULT_DATA_FILE): DataProvider {
    DataProvider.instance ??= new DataProvider(filePath);
    return DataProvider.instance;
  }

  /** Validates an explicit file without caching it (used to test the validator itself). */
  static LoadFrom(filePath: string): DataProvider {
    return new DataProvider(filePath);
  }

  GetEnvironment(): EnvironmentData {
    return this.data.environment;
  }

  GetData(): TestData {
    return this.data;
  }

  GetUser(key: UserKey): UserData {
    return this.data.users[key];
  }

  GetUserKeys(): UserKey[] {
    return Object.keys(this.data.users) as UserKey[];
  }

  GetMessage(path: string): string {
    const value = this.Get<unknown>(`messages.${path}`);
    if (typeof value !== 'string') throw new TestDataError(`messages.${path} is not a string`);
    return value;
  }

  GetPagePath(name: string): string {
    const page = this.data.pages.list.find((entry) => entry.name === name);
    if (!page) throw new TestDataError(`pages.list has no entry named "${name}"`);
    return page.path;
  }

  GetNavForRole(role: string): string[] {
    const items = this.data.rbac.navByRole[role];
    if (!items) throw new TestDataError(`rbac.navByRole has no role "${role}"`);
    return items;
  }

  /** Dotted-path accessor, e.g. Get<string>('patients.valid.0.firstName'). */
  Get<T>(path: string): T {
    let current: unknown = this.data;
    for (const part of path.split('.')) {
      if (current === null || typeof current !== 'object' || !(part in current)) {
        throw new TestDataError(`Test data path not found: ${path} (failed at "${part}")`);
      }
      current = (current as Record<string, unknown>)[part];
    }
    return current as T;
  }

  /** Relative date helper: ISO yyyy-mm-dd for today + offset days. */
  ResolveDate(daysFromToday: number): string {
    const date = new Date();
    date.setDate(date.getDate() + daysFromToday);
    return date.toISOString().slice(0, 10);
  }
}
