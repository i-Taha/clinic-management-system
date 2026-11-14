import { useContext, useState, type FormEvent } from 'react';
import { Banner, Button, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import { FormatDateTime, ToFieldMessages, ToMessage } from './form-errors';
import { TextArea } from './exam-tab';
import { AddAddendum, ListAddenda } from './vis-api';
import { useLoad } from './use-load';

/** US-VIS-005: dated addenda of a signed note; the original text is never edited. */
export function AddendaPanel({ noteId, canAdd, onAdded }: { noteId: string; canAdd: boolean; onAdded: () => void }) {
  const toast = useContext(ToastContext);
  const list = useLoad(() => ListAddenda(noteId), noteId);
  const [body, setBody] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!body.trim()) found.body = 'Addendum text is required';
    if (!reason.trim()) found.reason = 'A reason is required';
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    try {
      await AddAddendum(noteId, { body, reason: reason.trim() });
      toast.Show('Addendum added', 'success');
      setBody('');
      setReason('');
      list.Reload();
      onAdded();
    } catch (cause) {
      setErrors(ToFieldMessages(cause));
      setFormError(ToMessage(cause, 'Could not add addendum'));
    }
  }

  if (list.loading && !list.data) return <Skeleton lines={2} />;
  return (
    <div className="vis-addenda">
      <h4>Addenda</h4>
      {list.error ? <Banner kind="error">{list.error}</Banner> : null}
      {list.data?.length === 0 ? <p className="vis-muted">No addenda.</p> : null}
      <ul className="vis-addenda__list">
        {list.data?.map((entry) => (
          <li key={entry.id}>
            <div className="vis-muted">
              {FormatDateTime(entry.createdAt)} by {entry.authorName ?? 'unknown'} - reason: {entry.reason}
            </div>
            <p className="vis-pre">{entry.body}</p>
          </li>
        ))}
      </ul>
      {canAdd ? (
        <form onSubmit={(event) => void Submit(event)} noValidate>
          {formError ? <Banner kind="error">{formError}</Banner> : null}
          <TextArea label="New addendum" value={body} error={errors.body} onChange={setBody} />
          <TextField label="Reason" value={reason} error={errors.reason} onChange={(event) => setReason(event.target.value)} />
          <Button type="submit" variant="secondary">
            Add addendum
          </Button>
        </form>
      ) : null}
    </div>
  );
}
