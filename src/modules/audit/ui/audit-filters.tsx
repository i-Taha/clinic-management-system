import { Button, SelectField, TextField } from '../../../shared/ui-kit';
import { DayEndIso, DayStartIso, type AuditFilter } from './audit-api';

export interface FilterForm {
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  outcome: string;
  fromDay: string;
  toDay: string;
}

export const EMPTY_FORM: FilterForm = {
  userId: '',
  action: '',
  entityType: '',
  entityId: '',
  outcome: '',
  fromDay: '',
  toDay: '',
};

const OUTCOMES = [
  { value: 'success', label: 'Success' },
  { value: 'denied', label: 'Denied' },
  { value: 'failure', label: 'Failure' },
];

export function ToFilter(form: FilterForm): AuditFilter {
  const filter: AuditFilter = {};
  if (form.userId.trim()) filter.userId = form.userId.trim();
  if (form.action.trim()) filter.action = form.action.trim();
  if (form.entityType.trim()) filter.entityType = form.entityType.trim();
  if (form.entityId.trim()) filter.entityId = form.entityId.trim();
  if (form.outcome) filter.outcome = form.outcome as AuditFilter['outcome'];
  const from = DayStartIso(form.fromDay);
  const to = DayEndIso(form.toDay);
  if (from) filter.from = from;
  if (to) filter.to = to;
  return filter;
}

export function DateRangeError(form: FilterForm): string {
  return form.fromDay && form.toDay && form.fromDay > form.toDay
    ? 'The end date must not be before the start'
    : '';
}

interface Props {
  form: FilterForm;
  onChange: (form: FilterForm) => void;
  onApply: () => void;
  onReset: () => void;
}

export function AuditFilters({ form, onChange, onApply, onReset }: Props) {
  const set = (key: keyof FilterForm) => (value: string) => onChange({ ...form, [key]: value });
  return (
    <form
      className="aud-filters"
      aria-label="Audit filters"
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <TextField label="User ID" value={form.userId} onChange={(e) => set('userId')(e.target.value)} />
      <TextField
        label="Action"
        hint="Exact, e.g. patient.read"
        value={form.action}
        onChange={(e) => set('action')(e.target.value)}
      />
      <TextField
        label="Entity type"
        value={form.entityType}
        onChange={(e) => set('entityType')(e.target.value)}
      />
      <TextField label="Entity ID" value={form.entityId} onChange={(e) => set('entityId')(e.target.value)} />
      <SelectField
        label="Outcome"
        placeholder="Any outcome"
        options={OUTCOMES}
        value={form.outcome}
        onChange={(e) => set('outcome')(e.target.value)}
      />
      <TextField
        label="From (UTC date)"
        type="date"
        value={form.fromDay}
        onChange={(e) => set('fromDay')(e.target.value)}
      />
      <TextField
        label="To (UTC date)"
        type="date"
        value={form.toDay}
        error={DateRangeError(form)}
        onChange={(e) => set('toDay')(e.target.value)}
      />
      <div className="aud-filters__actions">
        <Button type="submit">Apply filters</Button>
        <Button variant="secondary" onClick={onReset}>
          Reset
        </Button>
      </div>
    </form>
  );
}
