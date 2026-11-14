import { Banner, Button } from '../../../shared/ui-kit';
import { DrugPicker } from './drug-picker';
import { LineGrid } from './line-grid';
import type { PrescriptionDto } from './rx-api';
import { useEditor } from './use-editor';
import { WarningPanel } from './warning-panel';

interface EditorProps {
  visitId: string;
  /** The saved draft being edited; omitted for a new prescription. */
  draft?: PrescriptionDto;
}

/** Create or edit a DRAFT prescription: drug picker, line grid, advisory warnings with an override reason. */
export function PrescriptionEditor({ visitId, draft }: EditorProps) {
  const editor = useEditor(visitId, draft);
  return (
    <div className="rx-page">
      {editor.message ? <Banner kind="error">{editor.message}</Banner> : null}
      <DrugPicker onPick={editor.Add} />
      {editor.lines.length === 0 ? (
        <p className="rx-muted">No lines yet. Search the catalogue above and pick a drug to add a line.</p>
      ) : (
        <LineGrid lines={editor.lines} errors={editor.errors} onChange={editor.Change} onRemove={editor.Remove} />
      )}
      <div className="cms-field">
        <label className="cms-field__label" htmlFor="rx-notes">Notes for the record (optional)</label>
        <textarea id="rx-notes" className="cms-input rx-textarea" maxLength={2000} value={editor.notes} onChange={(event) => editor.setNotes(event.target.value)} />
      </div>
      {editor.warnings.length > 0 ? (
        <WarningPanel warnings={editor.warnings} reason={editor.reason} reasonError={editor.reasonError} onReasonChange={editor.setReason} />
      ) : null}
      <div className="rx-actions">
        <Button variant="secondary" disabled={editor.saving} onClick={() => void editor.Persist(false)}>
          {editor.saving ? 'Saving...' : 'Save draft'}
        </Button>
        <Button disabled={editor.saving} onClick={() => void editor.Persist(true)}>Save and issue</Button>
      </div>
      <p className="rx-muted">Warnings are advisory and use only recorded allergies and the patient's active prescriptions.</p>
    </div>
  );
}
