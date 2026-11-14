import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ToastContext } from '../../../shared/ui-kit';
import { BuildBody, FromDto, GridErrors, NewLine, ValidateLines } from './editor-logic';
import type { EditableLine, LineField } from './line-grid';
import {
  CheckWarnings,
  CreatePrescription,
  IssuePrescription,
  ToFieldMessages,
  ToMessage,
  UpdatePrescription,
  type DrugHit,
  type LineInput,
  type PrescriptionDto,
  type RxWarning,
} from './rx-api';

function useLines(draft: PrescriptionDto | undefined, onEdited: () => void) {
  const [lines, setLines] = useState<EditableLine[]>(draft ? draft.lines.map(FromDto) : []);
  function Change(index: number, field: LineField, value: string): void {
    setLines((current) => current.map((line, position) => (position === index ? { ...line, [field]: value } : line)));
    onEdited();
  }
  function Add(hit: DrugHit): void {
    setLines((current) => [...current, NewLine(hit.itemId, hit.name)]);
    onEdited();
  }
  function Remove(index: number): void {
    setLines((current) => current.filter((_, position) => position !== index));
    onEdited();
  }
  return { lines, setLines, Change, Add, Remove };
}

/** State and actions of the prescription editor (kept out of the component so each piece stays small). */
export function useEditor(visitId: string, draft?: PrescriptionDto) {
  const navigate = useNavigate();
  const toast = useContext(ToastContext);
  const { lines, Change, Add, Remove } = useLines(draft, () => setWarnings([]));
  const [notes, setNotes] = useState(draft?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<RxWarning[]>([]);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  function LocalInputs(): LineInput[] | null {
    const { inputs, errors: localErrors } = ValidateLines(lines);
    setErrors(localErrors);
    if (lines.length === 0) setMessage('Add at least one drug from the catalogue.');
    else if (Object.keys(localErrors).length > 0) setMessage('Fix the highlighted fields.');
    else return inputs;
    return null;
  }

  async function Save(inputs: LineInput[], issueAfter: boolean): Promise<void> {
    const target = draft ? { patientId: draft.patientId } : { visitId };
    const check = await CheckWarnings(target, inputs, draft?.id);
    setWarnings(check.warnings);
    const overrideReason = reason.trim();
    const warned = check.warnings.length > 0;
    if (warned && overrideReason === '') {
      setReasonError('A reason is required to continue');
      return;
    }
    setReasonError(undefined);
    const body = BuildBody(inputs, notes, warned ? overrideReason : undefined);
    const saved = draft ? await UpdatePrescription(draft.id, body) : await CreatePrescription({ visitId, ...body });
    if (issueAfter) await IssuePrescription(saved.id, warned ? overrideReason : undefined);
    toast.Show(issueAfter ? 'Prescription issued' : 'Draft saved', 'success');
    navigate(`/prescriptions/${saved.id}`);
  }

  async function Persist(issueAfter: boolean): Promise<void> {
    setMessage(null);
    const inputs = LocalInputs();
    if (!inputs) return;
    setSaving(true);
    try {
      await Save(inputs, issueAfter);
    } catch (cause) {
      setErrors(GridErrors(ToFieldMessages(cause)));
      setMessage(ToMessage(cause, 'Could not save the prescription'));
    } finally {
      setSaving(false);
    }
  }

  return { lines, notes, setNotes, errors, message, warnings, reason, setReason, reasonError, saving, Change, Add, Remove, Persist };
}
