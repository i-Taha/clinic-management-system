import { useContext, useState, type FormEvent } from 'react';
import { Banner, Button, Modal, SelectField, TextField, ToastContext } from '../../../shared/ui-kit';
import { SaveLabResult, ToFieldMessages, ToMessage, type AbnormalFlag, type LabOrder, type LabResult } from './rx-api';

const FLAGS: Array<{ value: AbnormalFlag; label: string }> = [
  { value: 'unknown', label: 'Not assessed' },
  { value: 'normal', label: 'Normal' },
  { value: 'low', label: 'Low' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

interface Form {
  value: string;
  unit: string;
  range: string;
  flag: AbnormalFlag;
  comment: string;
}

function Initial(previous: LabResult | null): Form {
  const empty: Form = { value: '', unit: '', range: '', flag: 'unknown', comment: '' };
  if (!previous) return empty;
  return {
    value: previous.value,
    unit: previous.unit ?? '',
    range: previous.referenceRange ?? '',
    flag: previous.abnormalFlag,
    comment: previous.comment ?? '',
  };
}

function ToBody(form: Form) {
  return {
    result: form.value.trim(),
    abnormalFlag: form.flag,
    ...(form.unit.trim() ? { unit: form.unit.trim() } : {}),
    ...(form.range.trim() ? { referenceRange: form.range.trim() } : {}),
    ...(form.comment.trim() ? { comment: form.comment.trim() } : {}),
  };
}

/** Manual result entry (nurse). The abnormal flag is chosen by the person entering the result; it is never computed. */
export function LabResultDialog({ order, onClose, onDone }: { order: LabOrder; onClose: () => void; onDone: () => void }) {
  const toast = useContext(ToastContext);
  const corrected = order.result !== null;
  const [form, setForm] = useState<Form>(Initial(order.result));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const Bind = (key: keyof Form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setMessage(null);
    if (form.value.trim() === '') return setErrors({ result: 'Enter the result' });
    try {
      await SaveLabResult(order.id, ToBody(form));
      toast.Show(corrected ? 'Result corrected; the earlier value is kept in history' : 'Result saved', 'success');
      onDone();
    } catch (cause) {
      setErrors(ToFieldMessages(cause));
      setMessage(ToMessage(cause, 'Could not save the result'));
    }
  }

  return (
    <Modal title={`${corrected ? 'Correct' : 'Enter'} result: ${order.testName}`} onClose={onClose}>
      <form className="rx-form" noValidate onSubmit={(event) => void Submit(event)}>
        {message ? <Banner kind="error">{message}</Banner> : null}
        <TextField label="Result (text or number)" value={form.value} error={errors.result} maxLength={500} onChange={Bind('value')} />
        <TextField label="Unit" value={form.unit} error={errors.unit} maxLength={40} onChange={Bind('unit')} />
        <TextField label="Reference range (text)" value={form.range} maxLength={100} onChange={Bind('range')} />
        <SelectField label="Abnormal flag (your assessment)" options={FLAGS} value={form.flag} onChange={Bind('flag')} />
        <TextField label="Comment (optional)" value={form.comment} maxLength={500} onChange={Bind('comment')} />
        <div className="rx-actions">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save result</Button>
        </div>
      </form>
    </Modal>
  );
}
