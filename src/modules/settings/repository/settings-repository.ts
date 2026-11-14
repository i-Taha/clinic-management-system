import type { Db } from '../../../shared/db';
import type { SettingValueType, StoredSettingRow } from '../types/settings-types';

/** SQL for the `settings` table. Callers own the transaction. */
export class SettingsRepository {
  constructor(private readonly db: Db) {}

  FindAll(): StoredSettingRow[] {
    return this.db
      .prepare(
        'SELECT key, value, value_type AS valueType, updated_at AS updatedAt FROM settings ORDER BY key',
      )
      .all() as StoredSettingRow[];
  }

  Find(key: string): StoredSettingRow | undefined {
    return this.db
      .prepare(
        'SELECT key, value, value_type AS valueType, updated_at AS updatedAt FROM settings WHERE key = ?',
      )
      .get(key) as StoredSettingRow | undefined;
  }

  Upsert(
    db: Db,
    row: {
      key: string;
      value: string;
      valueType: SettingValueType;
      description: string;
      userId: string;
      now: string;
    },
  ): void {
    db.prepare(
      `INSERT INTO settings (key, value, value_type, description, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, value_type = excluded.value_type,
         updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    ).run(row.key, row.value, row.valueType, row.description, row.userId, row.now);
  }
}
