import type { Db } from '../../../shared/db';
import { SHOWCASE_ROLE_ID } from '../data/permission-matrix';
import type { StaffProfileRecord } from '../types/auth-types';

export interface StaffProfileInput {
  isDoctor: boolean;
  specialty: string | null;
  licenseNumber: string | null;
  calendarColor: string | null;
}

const STAFF_SELECT = `
  SELECT sp.id AS id, sp.user_id AS userId, u.display_name AS displayName, sp.is_doctor AS isDoctor,
         sp.specialty AS specialty, sp.license_number AS licenseNumber, sp.calendar_color AS calendarColor
  FROM staff_profiles sp JOIN users u ON u.id = sp.user_id`;

export class StaffProfileRepository {
  /** While `showcaseEnabled` is false the demo presenter is not offered as a doctor. */
  constructor(
    private readonly db: Db,
    private readonly showcaseEnabled = false,
  ) {}

  Insert(id: string, userId: string, input: StaffProfileInput, now: string): void {
    this.db
      .prepare(
        `INSERT INTO staff_profiles (id, user_id, is_doctor, specialty, license_number, calendar_color,
           created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        userId,
        input.isDoctor ? 1 : 0,
        input.specialty,
        input.licenseNumber,
        input.calendarColor,
        now,
        now,
      );
  }

  Update(userId: string, input: StaffProfileInput, now: string): void {
    this.db
      .prepare(
        `UPDATE staff_profiles SET is_doctor = ?, specialty = ?, license_number = ?, calendar_color = ?,
           updated_at = ? WHERE user_id = ?`,
      )
      .run(input.isDoctor ? 1 : 0, input.specialty, input.licenseNumber, input.calendarColor, now, userId);
  }

  FindById(id: string): StaffProfileRecord | undefined {
    return this.db.prepare(`${STAFF_SELECT} WHERE sp.id = ?`).get(id) as StaffProfileRecord | undefined;
  }

  FindByUserId(userId: string): StaffProfileRecord | undefined {
    return this.db.prepare(`${STAFF_SELECT} WHERE sp.user_id = ?`).get(userId) as
      StaffProfileRecord | undefined;
  }

  /** Active doctors only, ordered by name (scheduling dropdowns). */
  ListDoctors(): StaffProfileRecord[] {
    const hideShowcase = this.showcaseEnabled ? '' : ` AND u.role_id <> '${SHOWCASE_ROLE_ID}'`;
    return this.db
      .prepare(`${STAFF_SELECT} WHERE sp.is_doctor = 1 AND u.is_active = 1${hideShowcase} ORDER BY u.display_name`)
      .all() as StaffProfileRecord[];
  }
}
