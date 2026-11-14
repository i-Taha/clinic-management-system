import { useContext, useState } from 'react';
import { Banner, Button, ToastContext } from '../../../shared/ui-kit';
import { TextArea } from './exam-tab';
import { ToMessage } from './form-errors';
import { NoteCard } from './note-card';
import { CreateNote, type CurrentUser, type VisitDetail } from './vis-api';

/** US-VIS-003..005: notes of the visit. Only doctors (notes.write) can start a draft; authors edit and sign their own. */
export function NotesTab({ detail, user, onChanged }: { detail: VisitDetail; user: CurrentUser; onChanged: () => void }) {
  const toast = useContext(ToastContext);
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const can = (permission: string) => user.permissions.includes(permission);
  const open = detail.visit.status === 'open';

  async function Create(): Promise<void> {
    if (!body.trim()) {
      setError('Note text is required');
      return;
    }
    try {
      await CreateNote(detail.visit.id, body);
      toast.Show('Draft saved', 'success');
      setBody('');
      setError(null);
      onChanged();
    } catch (cause) {
      setError(ToMessage(cause, 'Could not save the draft'));
    }
  }

  return (
    <section className="vis-section" aria-labelledby="notes-heading">
      <h2 id="notes-heading">Notes</h2>
      {detail.notes.length === 0 ? <p className="vis-muted">No notes yet.</p> : null}
      {detail.notes.map((note) => (
        <NoteCard
          key={note.id}
          note={note}
          canEdit={can('notes.write') && note.createdBy === user.id}
          canSign={can('notes.sign') && note.createdBy === user.id}
          canAddendum={can('notes.addendum')}
          onChanged={onChanged}
        />
      ))}
      {can('notes.write') && open ? (
        <div className="vis-new-note">
          {error ? <Banner kind="error">{error}</Banner> : null}
          <TextArea label="New note" value={body} onChange={setBody} />
          <Button onClick={() => void Create()}>Save draft</Button>
        </div>
      ) : null}
    </section>
  );
}
