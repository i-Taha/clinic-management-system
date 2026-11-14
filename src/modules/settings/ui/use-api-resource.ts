import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../../shared/ui-kit';

export interface ApiResource<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  Reload(): void;
}

/** Loads a GET endpoint with loading and error state; `Reload()` fetches again. */
export function useApiResource<T>(path: string): ApiResource<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .Get<T>(path)
      .then((result) => {
        if (cancelled) return;
        setData(result.data);
        setError(null);
      })
      .catch((failure: unknown) => {
        if (!cancelled) setError(ErrorMessage(failure, 'Could not load this section.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const Reload = useCallback(() => setVersion((current) => current + 1), []);
  return { data, error, loading, Reload };
}

export function ErrorMessage(failure: unknown, fallback: string): string {
  return failure instanceof ApiError ? failure.message : fallback;
}
