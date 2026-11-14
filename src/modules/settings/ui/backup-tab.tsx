import { useContext, useState, type FormEvent } from 'react';
import {
  api,
  ApiError,
  Badge,
  Banner,
  Button,
  DataTable,
  Modal,
  Skeleton,
  TextField,
  ToastContext,
} from '../../../shared/ui-kit';
import type { BackupRegistryEntry, RestoreOutcome, VerifyResult } from '../types/backup-types';
import { SettingsFormTab } from './settings-form-tab';
import { ErrorMessage, useApiResource } from './use-api-resource';

interface BackupList {
  items: BackupRegistryEntry[];
  directory: string;
}

type Dialog = { kind: 'verify' | 'restore'; entry: BackupRegistryEntry } | { kind: 'create' } | null;

const MIN_PASSPHRASE = 12;

function StatusBadge({ entry }: { entry: BackupRegistryEntry }) {
  const kind = entry.status === 'failed' ? 'danger' : entry.status === 'started' ? 'warning' : 'success';
  return <Badge kind={kind}>{entry.status}</Badge>;
}

/** US-SET-003 and US-SET-004: encrypted backup, verification and restore with typed confirmation. */
export function BackupTab() {
  const resource = useApiResource<BackupList>('/backups');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<RestoreOutcome | null>(null);

  const Close = (): void => setDialog(null);
  const Done = (): void => {
    setDialog(null);
    resource.Reload();
  };

  return (
    <div>
      <h2 className="set-section-title">Backup and restore</h2>
      <Banner kind="warning" title="Keep your backup passphrase safe">
        The passphrase is never stored. Without it a backup cannot be opened. Keep a second copy of the backup
        files on external media.
      </Banner>
      {notice ? <RestoreNotice outcome={notice} /> : null}
      <p>
        Backup folder: <code>{resource.data?.directory ?? '...'}</code>
      </p>
      <Button onClick={() => setDialog({ kind: 'create' })}>Create backup now</Button>
      {resource.loading && !resource.data ? <Skeleton lines={4} /> : null}
      {resource.error ? <Banner kind="error">{resource.error}</Banner> : null}
      {resource.data ? (
        <DataTable
          caption="Backup and restore history"
          emptyTitle="No backups yet"
          emptyMessage="Create the first backup with the button above."
          rows={resource.data.items}
          RowKey={(entry) => entry.id}
          columns={[
            { key: 'when', header: 'When', Cell: (entry) => new Date(entry.createdAt).toLocaleString() },
            {
              key: 'kind',
              header: 'Type',
              Cell: (entry) => (entry.kind === 'backup' ? 'Backup' : 'Restore'),
            },
            { key: 'file', header: 'File', Cell: (entry) => <code>{entry.fileName}</code> },
            {
              key: 'size',
              header: 'Size',
              Cell: (entry) => (entry.sizeBytes === null ? '' : `${Math.round(entry.sizeBytes / 1024)} KB`),
            },
            {
              key: 'sha',
              header: 'SHA-256',
              Cell: (entry) => (entry.sha256 ? <code>{entry.sha256.slice(0, 16)}...</code> : ''),
            },
            { key: 'status', header: 'Status', Cell: (entry) => <StatusBadge entry={entry} /> },
            {
              key: 'actions',
              header: 'Actions',
              Cell: (entry) =>
                entry.kind === 'backup' && (entry.status === 'completed' || entry.status === 'verified') ? (
                  <span className="set-actions">
                    <Button variant="secondary" onClick={() => setDialog({ kind: 'verify', entry })}>
                      Verify
                    </Button>
                    <Button variant="danger" onClick={() => setDialog({ kind: 'restore', entry })}>
                      Restore
                    </Button>
                  </span>
                ) : null,
            },
          ]}
        />
      ) : null}
      <SettingsFormTab groups={['backup']} title="Backup folder" />
      {dialog?.kind === 'create' ? <CreateDialog onClose={Close} onDone={Done} /> : null}
      {dialog?.kind === 'verify' ? <VerifyDialog entry={dialog.entry} onClose={Close} onDone={Done} /> : null}
      {dialog?.kind === 'restore' ? (
        <RestoreDialog
          entry={dialog.entry}
          onClose={Close}
          onDone={(outcome) => {
            setNotice(outcome);
            Done();
          }}
        />
      ) : null}
    </div>
  );
}

function RestoreNotice({ outcome }: { outcome: RestoreOutcome }) {
  return (
    <Banner kind="success" title="Restore completed">
      Data restored from {outcome.restoredFrom}. A safety copy of the previous data was saved as{' '}
      {outcome.safetyBackupFile}. Please sign in again.
      {outcome.restartRequired ? ' The encryption key changed: restart the clinic application now.' : ''}
      {outcome.warnings.map((warning) => (
        <div key={warning}>{warning}</div>
      ))}
    </Banner>
  );
}

interface PassphraseDialogProps {
  title: string;
  submitLabel: string;
  destructive?: boolean;
  requireConfirmWord?: boolean;
  intro: string;
  onClose: () => void;
  Submit: (passphrase: string) => Promise<void>;
  extra?: string | null;
}

function PassphraseDialog(props: PassphraseDialogProps) {
  const [passphrase, setPassphrase] = useState('');
  const [confirmWord, setConfirmWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tooShort = passphrase.length > 0 && passphrase.length < MIN_PASSPHRASE;
  const ready =
    passphrase.length >= MIN_PASSPHRASE && (!props.requireConfirmWord || confirmWord === 'RESTORE');

  async function Run(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await props.Submit(passphrase);
    } catch (failure) {
      setError(ErrorMessage(failure, 'The operation failed.'));
      setBusy(false);
    }
  }

  return (
    <Modal
      title={props.title}
      onClose={props.onClose}
      actions={
        <>
          <Button variant="secondary" onClick={props.onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="set-passphrase-form"
            variant={props.destructive ? 'danger' : 'primary'}
            disabled={!ready || busy}
          >
            {busy ? 'Working...' : props.submitLabel}
          </Button>
        </>
      }
    >
      <form id="set-passphrase-form" onSubmit={(event) => void Run(event)} noValidate>
        <p>{props.intro}</p>
        {error ? <Banner kind="error">{error}</Banner> : null}
        {props.extra ? <Banner kind="warning">{props.extra}</Banner> : null}
        <TextField
          label="Backup passphrase"
          type="password"
          autoComplete="off"
          value={passphrase}
          onChange={(event) => setPassphrase(event.target.value)}
          hint={`At least ${MIN_PASSPHRASE} characters.`}
          error={tooShort ? `Use at least ${MIN_PASSPHRASE} characters.` : undefined}
        />
        {props.requireConfirmWord ? (
          <TextField
            label="Type RESTORE to confirm"
            autoComplete="off"
            value={confirmWord}
            onChange={(event) => setConfirmWord(event.target.value)}
          />
        ) : null}
      </form>
    </Modal>
  );
}

function CreateDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useContext(ToastContext);
  return (
    <PassphraseDialog
      title="Create encrypted backup"
      submitLabel="Create backup"
      intro="Choose a passphrase. You will need exactly this passphrase to verify or restore the backup."
      onClose={onClose}
      Submit={async (passphrase) => {
        await api.Post('/backups', { passphrase });
        toast.Show('Backup created.', 'success');
        onDone();
      }}
    />
  );
}

function VerifyDialog({
  entry,
  onClose,
  onDone,
}: {
  entry: BackupRegistryEntry;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useContext(ToastContext);
  return (
    <PassphraseDialog
      title="Verify backup"
      submitLabel="Verify"
      intro={`Checks the file ${entry.fileName}: checksum, decryption, database integrity and schema version.`}
      onClose={onClose}
      Submit={async (passphrase) => {
        const result = await api.Post<VerifyResult>(`/backups/${entry.id}/verify`, { passphrase });
        const failed = result.data.checks.find((check) => !check.ok);
        if (failed) throw new ApiError(200, 'VERIFY_FAILED', `${failed.name}: ${failed.detail}`);
        toast.Show('Backup verified.', 'success');
        onDone();
      }}
    />
  );
}

function RestoreDialog({
  entry,
  onClose,
  onDone,
}: {
  entry: BackupRegistryEntry;
  onClose: () => void;
  onDone: (outcome: RestoreOutcome) => void;
}) {
  return (
    <PassphraseDialog
      title="Restore from backup"
      submitLabel="Restore now"
      destructive
      requireConfirmWord
      intro={`Replace ALL current clinic data with the content of ${entry.fileName}. Changes made since that backup will be lost.`}
      extra="The clinic is placed in maintenance mode, the backup is verified first, and a safety copy of the current data is saved automatically."
      onClose={onClose}
      Submit={async (passphrase) => {
        const result = await api.Post<RestoreOutcome>('/backups/restore', {
          fileName: entry.fileName,
          passphrase,
          confirm: 'RESTORE',
        });
        onDone(result.data);
      }}
    />
  );
}
