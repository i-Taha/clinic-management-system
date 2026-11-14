/**
 * Process-wide maintenance flag. While a restore runs, SET rejects other API traffic with 503 and refuses a
 * second backup/restore. (The final database swap is synchronous, so no request can interleave with it.)
 */
export class MaintenanceState {
  private active = false;
  private since: string | null = null;

  get isActive(): boolean {
    return this.active;
  }

  Enter(nowIso: string): boolean {
    if (this.active) return false;
    this.active = true;
    this.since = nowIso;
    return true;
  }

  Leave(): void {
    this.active = false;
    this.since = null;
  }

  Describe(): { active: boolean; since: string | null } {
    return { active: this.active, since: this.since };
  }
}
