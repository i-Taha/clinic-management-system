import type { ClockPort } from '../../../shared/contracts';
import type { RoleRepository } from '../repository/role-repository';

const CACHE_MS = 30_000;

/** Role to permission lookup with a short cache (the mapping only changes through seeding). */
export class PermissionService {
  private readonly cache = new Map<string, { permissions: readonly string[]; loadedAt: number }>();

  constructor(
    private readonly roles: RoleRepository,
    private readonly clock: ClockPort,
  ) {}

  GetPermissions(roleId: string): readonly string[] {
    const nowMs = this.clock.Now().getTime();
    const cached = this.cache.get(roleId);
    if (cached && nowMs - cached.loadedAt < CACHE_MS) return cached.permissions;
    const permissions = Object.freeze(this.roles.PermissionsOf(roleId));
    this.cache.set(roleId, { permissions, loadedAt: nowMs });
    return permissions;
  }

  HasPermission(roleId: string, permission: string): boolean {
    return this.GetPermissions(roleId).includes(permission);
  }

  Invalidate(): void {
    this.cache.clear();
  }
}
