import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../../../shared/ui-kit';
import { INTEGRITY_POLL_MS, ShouldCheckOnRouteChange } from './integrity-schedule';

interface IntegrityStatusResponse {
  state: 'unknown' | 'ok' | 'failed';
}

/**
 * True while the audit chain's last full verification failed. Only runs when `enabled` (audit.read); a failed
 * poll keeps the last known answer so a network blip never hides or invents a failure.
 */
export function useIntegrityFailure(enabled: boolean): boolean {
  const { pathname } = useLocation();
  const [failed, setFailed] = useState(false);
  const lastCheckedMs = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      setFailed(false);
      lastCheckedMs.current = null;
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    const Check = async (): Promise<void> => {
      lastCheckedMs.current = Date.now();
      try {
        const status = await api.Get<IntegrityStatusResponse>('/audit/integrity-status');
        if (!cancelled) setFailed(status.data.state === 'failed');
      } catch {
        // keep the previous answer
      }
    };
    if (ShouldCheckOnRouteChange({ nowMs: Date.now(), lastCheckedMs: lastCheckedMs.current, pathname })) {
      void Check();
    }
    const timer = window.setInterval(() => void Check(), INTEGRITY_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [enabled, pathname]);

  return failed;
}
