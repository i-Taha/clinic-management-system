import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../../shared/ui-kit';
import { FetchAuditPage, type AuditFilter, type AuditRow } from './audit-api';

/** Loads keyset pages of audit rows; `load(filter)` replaces the list, `load(filter, after)` appends. */
export function useAuditRows() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [nextAfter, setNextAfter] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async (filter: AuditFilter, after?: number) => {
    setLoading(true);
    try {
      const page = await FetchAuditPage(filter, after);
      setRows((current) => (after === undefined ? page.items : [...current, ...page.items]));
      setNextAfter(page.nextAfter);
      setError('');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not load the audit log.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load({});
  }, [load]);

  useEffect(() => {
    void load({});
  }, [load]);

  return { rows, nextAfter, loading, error, load };
}
