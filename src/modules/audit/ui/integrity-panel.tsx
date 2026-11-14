import { useCallback, useEffect, useState } from 'react';
import { ApiError, Badge, Banner, Button } from '../../../shared/ui-kit';
import { FetchIntegrityStatus, RunVerification, type IntegrityStatus } from './audit-api';

function StateBadge({ state }: { state: IntegrityStatus['state'] }) {
  if (state === 'ok') return <Badge kind="success">Chain valid</Badge>;
  if (state === 'failed') return <Badge kind="danger">Integrity failure</Badge>;
  return <Badge kind="warning">Not verified yet</Badge>;
}

function ErrorText(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback;
}

function IntegrityFacts({ status }: { status: IntegrityStatus }) {
  return (
    <dl className="aud-facts">
      <div>
        <dt>Status</dt>
        <dd>
          <StateBadge state={status.state} />
        </dd>
      </div>
      <div>
        <dt>Last full check</dt>
        <dd>
          {status.lastVerifiedAt
            ? `${new Date(status.lastVerifiedAt).toLocaleString()} (${status.lastChecked ?? 0} entries)`
            : 'Never'}
        </dd>
      </div>
      <div>
        <dt>Entries</dt>
        <dd>{status.totalEntries}</dd>
      </div>
      <div>
        <dt>Head hash</dt>
        <dd className="aud-hash">{status.headHash}</dd>
      </div>
    </dl>
  );
}

/** Persistent integrity banner (shown while the last full verification failed) plus the status panel. */
export function IntegrityPanel({ canVerify, refreshKey }: { canVerify: boolean; refreshKey: number }) {
  const [status, setStatus] = useState<IntegrityStatus | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setStatus(await FetchIntegrityStatus());
      setError('');
    } catch (caught) {
      setError(ErrorText(caught, 'Could not load the integrity status.'));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const verify = async (): Promise<void> => {
    setBusy(true);
    try {
      await RunVerification();
      await load();
    } catch (caught) {
      setError(ErrorText(caught, 'Verification could not be completed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="aud-integrity" aria-labelledby="aud-integrity-title">
      {status?.state === 'failed' ? (
        <Banner kind="error" title="Audit log integrity failure">
          The hash chain is broken at entry {status.firstBadSeq}. The log may have been altered. Report this
          to the clinic security contact and keep a copy of the database file.
        </Banner>
      ) : null}
      {error ? <Banner kind="error">{error}</Banner> : null}
      <h2 id="aud-integrity-title" className="aud-section-title">
        Integrity status
      </h2>
      {status ? <IntegrityFacts status={status} /> : null}
      {canVerify ? (
        <Button variant="secondary" onClick={() => void verify()} disabled={busy}>
          {busy ? 'Verifying...' : 'Verify chain'}
        </Button>
      ) : null}
    </section>
  );
}
