import { useState, type FormEvent } from 'react';
import { Banner, Button, Modal, TextField } from '../../../shared/ui-kit';

const MIN_REASON = 5;

interface ReasonDialogProps {
  title: string;
  confirmLabel: string;
  /** Runs the audited action; throw an Error with a readable message to show it in the dialog. */
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}

/** Asks for the mandatory reason (G-04) before an export or print; the action is audited with it. */
export function ReasonDialog({ title, confirmLabel, onConfirm, onClose }: ReasonDialogProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < MIN_REASON) {
      setError(`Give a reason of at least ${MIN_REASON} characters`);
      return;
    }
    setError(null);
    setFormError(null);
    setBusy(true);
    try {
      await onConfirm(trimmed);
      onClose();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={title}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="rpt-reason-form" disabled={busy}>
            {busy ? 'Working...' : confirmLabel}
          </Button>
        </>
      }
    >
      <form id="rpt-reason-form" onSubmit={(event) => void Submit(event)} noValidate>
        {formError ? <Banner kind="error">{formError}</Banner> : null}
        <p>This action is recorded in the audit log together with your reason.</p>
        <TextField
          label="Reason"
          value={reason}
          maxLength={200}
          onChange={(event) => setReason(event.target.value)}
          error={error ?? undefined}
          autoFocus
          required
        />
      </form>
    </Modal>
  );
}
