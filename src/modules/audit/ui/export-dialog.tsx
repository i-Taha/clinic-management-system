import { useState } from 'react';
import { Button, Modal, TextField } from '../../../shared/ui-kit';
import { BuildExportUrl, type AuditFilter } from './audit-api';

const MAX_REASON = 500;

/** Export needs a stated reason (G-04). The server audits the export; the file has no source IPs or hashes. */
export function ExportDialog({ filter, onClose }: { filter: AuditFilter; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const submit = (): void => {
    const trimmed = reason.trim();
    if (trimmed === '') return setError('A reason is required to export audit data');
    if (trimmed.length > MAX_REASON) return setError(`The reason must be at most ${MAX_REASON} characters`);
    window.location.assign(BuildExportUrl(filter, trimmed));
    onClose();
  };

  return (
    <Modal
      title="Export audit log (CSV)"
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>Export CSV</Button>
        </>
      }
    >
      <p>The export uses the filters currently applied and is recorded in the audit log with your reason.</p>
      <TextField
        label="Reason for export"
        value={reason}
        maxLength={MAX_REASON}
        error={error}
        onChange={(event) => {
          setReason(event.target.value);
          setError('');
        }}
        required
      />
    </Modal>
  );
}
