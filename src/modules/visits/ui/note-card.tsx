import { useContext, useEffect, useRef, useState } from 'react';
import { Badge, Banner, Button, ConfirmDialog, ToastContext } from '../../../shared/ui-kit';
import { AddendaPanel } from './addenda-panel';
import { TextArea } from './exam-tab';
import { FormatDateTime, ToMessage } from './form-errors';
import { SaveNote, SignNote, type Note } from './vis-api';

const AUTOSAVE_MS = 2000;

type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

/** Draft text with auto-save 2 seconds after the last edit (AC-VIS-003-1); every save is audited by the server. */
function useDraft(noteId: string, initial: string, editable: boolean) {
  const [body, setBody] = useState(initial);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [error, setError] = useState<string | null>(null);
  const lastSaved = useRef(initial);

  async function Save(): Promise<boolean> {
    if (body === lastSaved.current) return true;
    if (!body.trim()) {
      setError('A note cannot be empty');
      return false;
    }
    setStatus('saving');
    try {
      await SaveNote(noteId, body);
      lastSaved.current = body;
      setStatus('saved');
      setError(null);
      return true;
    } catch (cause) {
      setStatus('error');
      setError(ToMessage(cause, 'Could not save the draft'));
      return false;
    }
  }

  useEffect(() => {
    if (!editable || body === lastSaved.current) return undefined;
    setStatus('unsaved');
    const timer = window.setTimeout(() => void Save(), AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
    // Save closes over the latest body; the effect restarts on every edit.
  }, [body]);

  return { body, setBody, status, error, setError, Save };
}

interface NoteCardProps {
  note: Note;
  canEdit: boolean;
  canSign: boolean;
  canAddendum: boolean;
  onChanged: () => void;
}

/** One note: editable draft with auto-save and a sign confirmation, or a locked signed note with addenda. */
export function NoteCard({ note, canEdit, canSign, canAddendum, onChanged }: NoteCardProps) {
  const toast = useContext(ToastContext);
  const draft = note.status === 'draft';
  const editable = draft && canEdit;
  const { body, setBody, status, error, setError, Save } = useDraft(note.id, note.body, editable);
  const [confirming, setConfirming] = useState(false);

  async function Sign(): Promise<void> {
    setConfirming(false);
    if (!(await Save())) return;
    try {
      await SignNote(note.id);
      toast.Show('Note signed and locked', 'success');
      onChanged();
    } catch (cause) {
      setError(ToMessage(cause, 'Could not sign the note'));
    }
  }

  const statusText = { saved: 'All changes saved', saving: 'Saving...', unsaved: 'Unsaved changes', error: 'Save failed' }[status];
  return (
    <article className="vis-note" aria-label={`Clinical note, ${note.status}`}>
      <div className="vis-note__head">
        <Badge kind={draft ? 'warning' : 'success'}>{draft ? 'Draft' : 'Signed'}</Badge>
        <span className="vis-muted">
          {draft ? `Created ${FormatDateTime(note.createdAt)}` : `Signed ${FormatDateTime(note.signedAt ?? note.createdAt)}`}
        </span>
      </div>
      {error ? <Banner kind="error">{error}</Banner> : null}
      {!draft && note.integrityOk === false ? (
        <Banner kind="error" title="Integrity check failed">
          The stored integrity code of this signed note does not match its text. Report this to the administrator.
        </Banner>
      ) : null}
      {editable ? (
        <>
          <TextArea label="Note text" value={body} onChange={setBody} />
          <div className="vis-note__actions">
            <span className="vis-muted" role="status">
              {statusText}
            </span>
            <Button variant="secondary" onClick={() => void Save()}>
              Save draft
            </Button>
            {canSign ? <Button onClick={() => setConfirming(true)}>Sign note</Button> : null}
          </div>
        </>
      ) : (
        <p className="vis-pre">{note.body}</p>
      )}
      {!draft ? <AddendaPanel noteId={note.id} canAdd={canAddendum} onAdded={onChanged} /> : null}
      {confirming ? (
        <ConfirmDialog
          title="Sign and lock this note?"
          message="After signing, the note can no longer be edited. Corrections must be added as dated addenda."
          confirmLabel="Sign and lock"
          onCancel={() => setConfirming(false)}
          onConfirm={() => void Sign()}
        />
      ) : null}
    </article>
  );
}
