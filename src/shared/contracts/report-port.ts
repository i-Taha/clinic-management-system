/** Read-only query exposed by a module to RPT. RPT never runs SQL on foreign tables (architecture 4). */
export interface ReportQueryPort {
  /** Owning module code, e.g. 'PAT'. */
  moduleCode: string;
  /** Query name, e.g. 'patients.registeredByDay'. */
  name: string;
  Execute(params: Record<string, unknown>): unknown;
}

export interface ReportQueryRegistry {
  Register(port: ReportQueryPort): void;
  List(): readonly ReportQueryPort[];
  Find(name: string): ReportQueryPort | undefined;
}
