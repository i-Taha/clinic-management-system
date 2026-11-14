import type { ZodType } from 'zod';
import type { ReportQueryRegistry } from '../../../shared/contracts';
import type { Logger } from '../../../shared/logger';

/**
 * The only way RPT obtains data: read-only queries registered by the owning modules (BR-RPT-03).
 * Returns null when a query is missing, throws or returns an unexpected shape, so callers degrade to "not available".
 * Only the query name is logged, never parameters or rows.
 */
export class ReportQueryGateway {
  constructor(
    private readonly registry: ReportQueryRegistry,
    private readonly logger: Logger,
  ) {}

  Has(name: string): boolean {
    return this.registry.Find(name) !== undefined;
  }

  Run<T>(name: string, schema: ZodType<T>, params: Record<string, unknown> = {}): T | null {
    const query = this.registry.Find(name);
    if (!query) return null;
    try {
      const parsed = schema.safeParse(query.Execute(params));
      if (parsed.success) return parsed.data;
      this.logger.Warn('report query returned an unexpected shape', { query: name });
    } catch (error) {
      this.logger.Warn('report query failed', {
        query: name,
        error: error instanceof Error ? error.message.slice(0, 120) : 'unknown',
      });
    }
    return null;
  }
}
