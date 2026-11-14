import { useCallback, useContext, useEffect, useState } from 'react';
import { Banner, Button, ConfirmDialog, DataTable, TextField, ToastContext, type DataColumn } from '../../../shared/ui-kit';
import { LocalDateTime } from '../types/time-utils';
import { AddTimeOff, LoadTimeOff, RemoveTimeOff, type TimeOffDto } from './apt-api';
import { ErrorText, FormatDateTime } from './format';

/** Time off (leave) blocks of one doctor. Existing appointments inside a block are reported, not cancelled. */
export function TimeOffPanel({ doctorId }: { doctorId: string }) {
  const toast = useContext(ToastContext);
  const [entries, setEntries] = useState<TimeOffDto[] | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [removing, setRemoving] = useState<TimeOffDto | null>(null);

  const load = useCallback(async () => {
    try {
      setEntries(await LoadTimeOff(doctorId));
    } catch (caught) {
      setEntries([]);
      setProblem(ErrorText(caught, 'Could not load time off.'));
    }
  }, [doctorId]);

  useEffect(() => {
    setEntries(null);
    void load();
  }, [load]);

  const add = async (): Promise<void> => {
    const found: Record<string, string> = {};
    if (!startDate) found.start = 'Choose the first day off';
    if (!endDate) found.end = 'Choose the last day off';
    if (startDate && endDate && endDate < startDate) found.end = 'The last day must not be before the first day';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setProblem(null);
    try {
      const startsAt = LocalDateTime(startDate, '00:00').toISOString();
      const lastDay = LocalDateTime(endDate, '00:00');
      const endsAt = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() + 1).toISOString();
      const created = await AddTimeOff(doctorId, startsAt, endsAt, reason);
      const affected = created.affectedAppointments ?? 0;
      toast.Show(affected > 0 ? `Time off added. ${affected} existing appointment(s) need attention.` : 'Time off added', 'success');
      setStartDate('');
      setEndDate('');
      setReason('');
      await load();
    } catch (caught) {
      setProblem(ErrorText(caught, 'Could not add time off.'));
    }
  };

  const remove = async (entry: TimeOffDto): Promise<void> => {
    setRemoving(null);
    try {
      await RemoveTimeOff(doctorId, entry.id);
      toast.Show('Time off removed', 'success');
      await load();
    } catch (caught) {
      toast.Show(ErrorText(caught, 'Could not remove time off.'), 'error');
    }
  };

  const columns: Array<DataColumn<TimeOffDto>> = [
    { key: 'from', header: 'From', Cell: (row) => FormatDateTime(row.startsAt) },
    { key: 'to', header: 'To', Cell: (row) => FormatDateTime(row.endsAt) },
    { key: 'reason', header: 'Reason', Cell: (row) => row.reason ?? '' },
    {
      key: 'actions',
      header: 'Actions',
      Cell: (row) => (
        <Button variant="ghost" onClick={() => setRemoving(row)}>
          Remove
        </Button>
      ),
    },
  ];

  return (
    <section aria-labelledby="apt-timeoff-heading" className="apt-timeoff">
      <h2 id="apt-timeoff-heading">Time off</h2>
      {problem ? <Banner kind="error">{problem}</Banner> : null}
      <div className="apt-toolbar">
        <TextField label="First day off" type="date" value={startDate} error={errors.start} onChange={(event) => setStartDate(event.target.value)} />
        <TextField label="Last day off" type="date" value={endDate} error={errors.end} onChange={(event) => setEndDate(event.target.value)} />
        <TextField label="Reason (optional)" maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />
        <Button onClick={() => void add()}>Add time off</Button>
      </div>
      {entries ? (
        <DataTable caption="Time off" columns={columns} rows={entries} RowKey={(row) => row.id} emptyTitle="No time off" emptyMessage="This doctor has no leave blocks." />
      ) : null}
      {removing ? (
        <ConfirmDialog
          title="Remove time off"
          message={`Remove the time off starting ${FormatDateTime(removing.startsAt)}? Slots in this period become bookable again.`}
          confirmLabel="Remove"
          destructive
          onCancel={() => setRemoving(null)}
          onConfirm={() => void remove(removing)}
        />
      ) : null}
    </section>
  );
}
