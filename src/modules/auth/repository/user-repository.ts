import type { Db } from '../../../shared/db';
import { SHOWCASE_ROLE_ID } from '../data/permission-matrix';
import type { UserRecord } from '../types/auth-types';

const USER_SELECT = `
  SELECT u.id AS id, u.username AS username, u.display_name AS displayName, u.role_id AS roleId,
         r.name AS roleName, u.password_hash AS passwordHash, u.must_change_password AS mustChangePassword,
         u.is_active AS isActive, u.failed_attempts AS failedAttempts, u.locked_until AS lockedUntil,
         u.last_login_at AS lastLoginAt, u.password_changed_at AS passwordChangedAt,
         u.created_at AS createdAt, u.updated_at AS updatedAt,
         sp.id AS staffId, sp.is_doctor AS isDoctor, sp.specialty AS specialty,
         sp.license_number AS licenseNumber, sp.calendar_color AS calendarColor
  FROM users u
  JOIN roles r ON r.id = u.role_id
  LEFT JOIN staff_profiles sp ON sp.user_id = u.id`;

export interface UserSearch {
  q: string | null;
  roleId: string | null;
  active: number | null;
  limit: number;
  offset: number;
}

export interface NewUserRow {
  id: string;
  username: string;
  displayName: string;
  roleId: string;
  passwordHash: string;
  mustChangePassword: number;
  createdBy: string | null;
  now: string;
}

export class UserRepository {
  /** While `showcaseEnabled` is false the demo-only showcase users are left out of admin lists. */
  constructor(
    private readonly db: Db,
    private readonly showcaseEnabled = false,
  ) {}

  FindById(id: string): UserRecord | undefined {
    return this.db.prepare(`${USER_SELECT} WHERE u.id = ?`).get(id) as UserRecord | undefined;
  }

  FindByUsername(username: string): UserRecord | undefined {
    return this.db.prepare(`${USER_SELECT} WHERE u.username = ?`).get(username) as UserRecord | undefined;
  }

  Search(filter: UserSearch): { rows: UserRecord[]; total: number } {
    const like = filter.q ? `%${filter.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
    const params = [like, like, like, filter.roleId, filter.roleId, filter.active, filter.active];
    const hideShowcase = this.showcaseEnabled ? '' : ` AND u.role_id <> '${SHOWCASE_ROLE_ID}'`;
    const where = `WHERE (? IS NULL OR u.username LIKE ? ESCAPE '\\' OR u.display_name LIKE ? ESCAPE '\\')
      AND (? IS NULL OR u.role_id = ?) AND (? IS NULL OR u.is_active = ?)${hideShowcase}`;
    const rows = this.db
      .prepare(`${USER_SELECT} ${where} ORDER BY u.username LIMIT ? OFFSET ?`)
      .all(...params, filter.limit, filter.offset) as UserRecord[];
    const count = this.db.prepare(`SELECT COUNT(*) AS total FROM users u ${where}`).get(...params) as {
      total: number;
    };
    return { rows, total: count.total };
  }

  Insert(row: NewUserRow): void {
    this.db
      .prepare(
        `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at,
           must_change_password, is_active, failed_attempts, created_at, created_by, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)`,
      )
      .run(
        row.id,
        row.username,
        row.displayName,
        row.roleId,
        row.passwordHash,
        row.now,
        row.mustChangePassword,
        row.now,
        row.createdBy,
        row.now,
      );
  }

  UpdateProfile(id: string, displayName: string, roleId: string, now: string): void {
    this.db
      .prepare('UPDATE users SET display_name = ?, role_id = ?, updated_at = ? WHERE id = ?')
      .run(displayName, roleId, now, id);
  }

  SetActive(id: string, active: boolean, now: string): void {
    this.db
      .prepare(
        'UPDATE users SET is_active = ?, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?',
      )
      .run(active ? 1 : 0, now, id);
  }

  SetPassword(id: string, passwordHash: string, mustChange: boolean, now: string): void {
    this.db
      .prepare(
        `UPDATE users SET password_hash = ?, password_changed_at = ?, must_change_password = ?,
           failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?`,
      )
      .run(passwordHash, now, mustChange ? 1 : 0, now, id);
  }

  /** Replaces the stored hash with a stronger one (rehash on login) without touching other state. */
  ReplaceHash(id: string, passwordHash: string): void {
    this.db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, id);
  }

  /** Atomically increments the failure counter and returns the new value. */
  RegisterFailure(id: string, now: string): number {
    this.db
      .prepare('UPDATE users SET failed_attempts = failed_attempts + 1, updated_at = ? WHERE id = ?')
      .run(now, id);
    const row = this.db
      .prepare('SELECT failed_attempts AS failedAttempts FROM users WHERE id = ?')
      .get(id) as {
      failedAttempts: number;
    };
    return row.failedAttempts;
  }

  Lock(id: string, until: string, now: string): void {
    this.db
      .prepare('UPDATE users SET locked_until = ?, failed_attempts = 0, updated_at = ? WHERE id = ?')
      .run(until, now, id);
  }

  RegisterSuccess(id: string, now: string): void {
    this.db
      .prepare(
        'UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?',
      )
      .run(now, now, id);
  }

  CountActiveAdmins(): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS total FROM users WHERE role_id = 'admin' AND is_active = 1")
      .get() as { total: number };
    return row.total;
  }
}
