import type { Db } from '../../../shared/db';
import { PERMISSION_DEFINITIONS, ROLE_DEFINITIONS } from '../data/permission-matrix';

export interface RoleWithPermissions {
  id: string;
  name: string;
  description: string;
  permissions: string[];
}

export class RoleRepository {
  constructor(private readonly db: Db) {}

  ListWithPermissions(): RoleWithPermissions[] {
    const roles = this.db.prepare('SELECT id, name, description FROM roles ORDER BY name').all() as Array<{
      id: string;
      name: string;
      description: string;
    }>;
    return roles.map((role) => ({ ...role, permissions: this.PermissionsOf(role.id) }));
  }

  Exists(roleId: string): boolean {
    return this.db.prepare('SELECT 1 FROM roles WHERE id = ?').get(roleId) !== undefined;
  }

  PermissionsOf(roleId: string): string[] {
    return (
      this.db
        .prepare('SELECT permission_id AS id FROM role_permissions WHERE role_id = ? ORDER BY permission_id')
        .all(roleId) as Array<{ id: string }>
    ).map((row) => row.id);
  }
}

/**
 * Idempotently loads roles, permissions and the role-to-permission mapping from the matrix
 * (security-design 4.1). Stale mappings not present in the matrix are removed so the matrix stays authoritative.
 */
export function SyncRolesAndPermissions(db: Db): void {
  const insertRole = db.prepare('INSERT OR IGNORE INTO roles (id, name, description) VALUES (?, ?, ?)');
  const insertPermission = db.prepare(
    'INSERT OR IGNORE INTO permissions (id, module, action, description) VALUES (?, ?, ?, ?)',
  );
  const insertMapping = db.prepare(
    'INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)',
  );
  const clearMappings = db.prepare('DELETE FROM role_permissions');
  const run = db.transaction(() => {
    for (const role of ROLE_DEFINITIONS) insertRole.run(role.id, role.name, role.description);
    clearMappings.run();
    for (const permission of PERMISSION_DEFINITIONS) {
      const [moduleName, ...rest] = permission.id.split('.');
      insertPermission.run(permission.id, moduleName, rest.join('.'), permission.description);
      for (const roleId of permission.roles) insertMapping.run(roleId, permission.id);
    }
  });
  run();
}
