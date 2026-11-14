import type { Db } from '../../../shared/db';

export interface EncryptedColumnStats {
  table: string;
  column: string;
  /** Rows where the column is not NULL. */
  populated: number;
  /** Populated rows holding a `v1.<keyId>.<iv>.<tag>.<data>` envelope. */
  enveloped: number;
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Read-only introspection of `*_enc` columns (naming convention for PHI, data-model section 2). */
export class EncryptionRepository {
  constructor(private readonly db: Db) {}

  /** Counts envelope-formatted values per `_enc` column. Values themselves are never read out. */
  CollectColumnStats(): EncryptedColumnStats[] {
    const columns = this.db
      .prepare(
        `SELECT m.name AS tableName, p.name AS columnName
         FROM sqlite_master m, pragma_table_info(m.name) p
         WHERE m.type = 'table' AND m.name NOT LIKE 'sqlite_%' AND p.name LIKE '%\\_enc' ESCAPE '\\'
         ORDER BY m.name, p.cid`,
      )
      .all() as Array<{ tableName: string; columnName: string }>;
    return columns
      .filter((entry) => IDENTIFIER.test(entry.tableName) && IDENTIFIER.test(entry.columnName))
      .map((entry) => {
        const row = this.db
          .prepare(
            `SELECT COUNT("${entry.columnName}") AS populated,
                    COALESCE(SUM(CASE WHEN "${entry.columnName}" LIKE 'v1.%.%.%.%' THEN 1 ELSE 0 END), 0) AS enveloped
             FROM "${entry.tableName}"`,
          )
          .get() as { populated: number; enveloped: number };
        return { table: entry.tableName, column: entry.columnName, ...row };
      });
  }
}
