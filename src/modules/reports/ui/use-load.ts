import { useCallback, useEffect, useState } from 'react';

export interface LoadState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  Reload(): void;
}

/** Loads data on mount and whenever `key` changes; exposes Reload for manual and timed refreshes. */
export function useLoad<T>(Fetch: () => Promise<T>, key: string): LoadState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Fetch()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Something went wrong');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // `Fetch` is recreated on every render; `key` describes when a reload is really needed.
  }, [key, version]);

  const Reload = useCallback(() => setVersion((current) => current + 1), []);
  return { data, error, loading, Reload };
}
