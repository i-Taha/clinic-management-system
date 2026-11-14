import { Badge, Banner, DataTable, Skeleton } from '../../../shared/ui-kit';
import type { EncryptionStatus } from '../service/encryption-status-service';
import type { RetentionReview } from '../service/retention-service';
import { SettingsFormTab } from './settings-form-tab';
import { useApiResource } from './use-api-resource';

/** US-SET-006: retention settings and the review report. The system never deletes anything automatically. */
export function RetentionTab() {
  const resource = useApiResource<RetentionReview>('/retention/review');
  const review = resource.data;
  return (
    <div>
      <SettingsFormTab groups={['retention']} title="Retention" />
      <h2 className="set-section-title">Retention review</h2>
      <Banner kind="info">
        Review only. No record is ever deleted automatically; any deletion is a manual, documented decision.
        The documented minimum is 6 years.
      </Banner>
      {resource.loading && !review ? <Skeleton lines={3} /> : null}
      {resource.error ? <Banner kind="error">{resource.error}</Banner> : null}
      {review ? (
        <div>
          <p>
            Retention: {review.retentionYears} years after the last encounter. Records with a last encounter
            on or before {new Date(review.cutoff).toLocaleDateString()} are past retention.
          </p>
          {review.sourceAvailable ? (
            <p>
              <strong>{review.pastRetentionCount}</strong> of {review.patientsConsidered} patient records are
              past retention{review.truncated ? ' (first 500 IDs shown)' : ''}.
            </p>
          ) : (
            <Banner kind="warning">{review.note}</Banner>
          )}
          {review.pastRetentionPatientIds.length > 0 ? (
            <DataTable
              caption="Patient IDs past retention"
              rows={review.pastRetentionPatientIds}
              RowKey={(id) => id}
              columns={[{ key: 'id', header: 'Patient ID', Cell: (id) => <code>{id}</code> }]}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** US-SET-005: shows whether PHI columns hold ciphertext. Never displays patient data. */
export function EncryptionTab() {
  const resource = useApiResource<EncryptionStatus>('/encryption/status');
  const status = resource.data;
  if (resource.loading && !status) return <Skeleton lines={5} />;
  if (resource.error) return <Banner kind="error">{resource.error}</Banner>;
  if (!status) return null;
  return (
    <div>
      <h2 className="set-section-title">Encryption at rest</h2>
      <p>
        <Badge kind={status.healthy ? 'success' : 'danger'}>
          {status.healthy ? 'All stored values encrypted' : 'Attention needed'}
        </Badge>{' '}
        {status.algorithm}, key {status.keyId}. Last key rotation:{' '}
        {status.lastRotation ?? 'none (rotation is not part of the MVP)'}.
      </p>
      {!status.healthy ? (
        <Banner kind="error">
          {status.valuesNotEncrypted} stored value(s) are not encrypted. Report this to your administrator
          immediately.
        </Banner>
      ) : null}
      <p className="cms-field__hint">{status.note}</p>
      <DataTable
        caption="Encrypted columns"
        emptyTitle="No encrypted columns found"
        rows={status.columns}
        RowKey={(column) => `${column.table}.${column.column}`}
        columns={[
          { key: 'column', header: 'Column', Cell: (column) => `${column.table}.${column.column}` },
          { key: 'populated', header: 'Values stored', Cell: (column) => column.populated },
          { key: 'encrypted', header: 'Encrypted', Cell: (column) => column.encrypted },
          {
            key: 'plain',
            header: 'Not encrypted',
            Cell: (column) =>
              column.notEncrypted > 0 ? <Badge kind="danger">{column.notEncrypted}</Badge> : 0,
          },
        ]}
      />
    </div>
  );
}
