import { useContext, useState, type FormEvent } from 'react';
import { Banner, Button, SelectField, TextField, ToastContext } from '../../../shared/ui-kit';
import { CreateLabOrder, ListLabTests, ToFieldMessages, ToMessage } from './rx-api';
import { useLoad } from './use-load';

/** Order a lab test for the visit. Test names come from the configurable list kept in Settings. */
export function LabOrderForm({ visitId, onDone }: { visitId: string; onDone: () => void }) {
  const toast = useContext(ToastContext);
  const tests = useLoad(ListLabTests, 'tests');
  const [testName, setTestName] = useState('');
  const [priority, setPriority] = useState('routine');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setMessage(null);
    if (testName === '') return setErrors({ testName: 'Choose a test' });
    setErrors({});
    try {
      await CreateLabOrder({ visitId, testName, priority, ...(notes.trim() ? { notes: notes.trim() } : {}) });
      toast.Show('Lab order saved', 'success');
      setTestName('');
      setNotes('');
      onDone();
    } catch (cause) {
      setErrors(ToFieldMessages(cause));
      setMessage(ToMessage(cause, 'Could not save the order'));
    }
  }

  return (
    <form className="rx-form" noValidate onSubmit={(event) => void Submit(event)}>
      <h2>Order a lab test</h2>
      {message ? <Banner kind="error">{message}</Banner> : null}
      <SelectField
        label="Test"
        placeholder="Choose a test"
        options={(tests.data ?? []).map((name) => ({ value: name, label: name }))}
        value={testName}
        error={errors.testName}
        onChange={(event) => setTestName(event.target.value)}
      />
      <SelectField
        label="Priority"
        options={[
          { value: 'routine', label: 'Routine' },
          { value: 'urgent', label: 'Urgent' },
        ]}
        value={priority}
        onChange={(event) => setPriority(event.target.value)}
      />
      <TextField label="Notes (optional)" value={notes} maxLength={500} onChange={(event) => setNotes(event.target.value)} />
      <Button type="submit">Save order</Button>
    </form>
  );
}
