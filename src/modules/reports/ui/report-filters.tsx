import { useState, type FormEvent } from 'react';
import { Button, SelectField, TextField } from '../../../shared/ui-kit';
import { DaysAgo, ToDateInput } from './format';
import type { ReportParams } from './reports-api';

/** Which filters each report offers. */
const HAS_RANGE = new Set(['appointments', 'patients', 'revenue']);

export function DefaultParams(name: string): ReportParams {
  if (HAS_RANGE.has(name)) {
    const base: ReportParams = { from: DaysAgo(29), to: ToDateInput(new Date()) };
    return name === 'revenue' ? { ...base, groupBy: 'day' } : base;
  }
  if (name === 'outstanding') return { asOf: ToDateInput(new Date()) };
  return {};
}

interface FieldsProps {
  name: string;
  values: ReportParams;
  Bind: (field: string) => (event: { target: { value: string } }) => void;
  error: string | null;
}

/** The inputs of one report (date range, grouping, as-of date or expiry window). */
function SpecificFields({ name, values, Bind, error }: FieldsProps) {
  if (name === 'outstanding') return <TextField label="As of" type="date" value={values.asOf ?? ''} onChange={Bind('asOf')} />;
  if (name === 'stock') {
    return (
      <TextField
        label="Expiring within (days)"
        type="number"
        min={1}
        max={365}
        value={values.withinDays ?? ''}
        onChange={Bind('withinDays')}
        hint="Leave empty to use the clinic setting"
      />
    );
  }
  return (
    <>
      <TextField label="From" type="date" value={values.from ?? ''} onChange={Bind('from')} />
      <TextField label="To" type="date" value={values.to ?? ''} onChange={Bind('to')} error={error ?? undefined} />
      {name === 'revenue' ? (
        <SelectField
          label="Group by"
          value={values.groupBy ?? 'day'}
          onChange={Bind('groupBy')}
          options={[
            { value: 'day', label: 'Day' },
            { value: 'service', label: 'Service' },
            { value: 'doctor', label: 'Doctor' },
          ]}
        />
      ) : null}
    </>
  );
}

interface ReportFiltersProps {
  name: string;
  applied: ReportParams;
  onApply: (params: ReportParams) => void;
}

/** Date filters with inline validation (an end date before the start date is refused, AC-RPT-002-2). */
export function ReportFilters({ name, applied, onApply }: ReportFiltersProps) {
  const [values, setValues] = useState<ReportParams>(applied);
  const [error, setError] = useState<string | null>(null);
  const Bind = (field: string) => (event: { target: { value: string } }) =>
    setValues({ ...values, [field]: event.target.value });

  function Submit(event: FormEvent): void {
    event.preventDefault();
    if (values.from && values.to && values.to < values.from) {
      setError('End date must be on or after the start date');
      return;
    }
    setError(null);
    onApply(name === 'outstanding' ? { ...values, page: '1' } : values);
  }

  return (
    <form className="rpt-filters cms-no-print" onSubmit={Submit} noValidate>
      <SpecificFields name={name} values={values} Bind={Bind} error={error} />
      <Button type="submit">Run report</Button>
    </form>
  );
}
