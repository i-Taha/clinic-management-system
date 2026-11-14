import { useContext, useState, type FormEvent } from 'react';
import { Banner, Button, DataTable, TextField, ToastContext, type DataColumn } from '../../../shared/ui-kit';
import { FormatDateTime, ToFieldMessages, ToMessage } from './form-errors';
import { RecordVitals, type VisitDetail, type VitalsRecord } from './vis-api';
import { EmptyVitalValues, ShowRange, ShowVital, ToVitalsPayload, VITAL_FIELDS, type VitalValues } from './vitals-fields';

const COLUMNS: DataColumn<VitalsRecord>[] = [
  { key: 'time', header: 'Recorded', Cell: (row) => FormatDateTime(row.recordedAt) },
  ...VITAL_FIELDS.map((field) => ({
    key: field.name,
    header: `${field.label} (${field.unit})`,
    Cell: (row: VitalsRecord) => ShowVital(field, row[field.name]),
  })),
];

interface VitalsTabProps {
  detail: VisitDetail;
  canWrite: boolean;
  onSaved: () => void;
}

/** US-VIS-001: vitals entry with server-side range validation (G-11) and the list of recorded sets. */
export function VitalsTab({ detail, canWrite, onSaved }: VitalsTabProps) {
  const toast = useContext(ToastContext);
  const [values, setValues] = useState<VitalValues>(EmptyVitalValues());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const open = detail.visit.status === 'open';

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const { payload, errors: found } = ToVitalsPayload(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await RecordVitals(detail.visit.id, payload);
      toast.Show('Vitals recorded', 'success');
      setValues(EmptyVitalValues());
      onSaved();
    } catch (cause) {
      setErrors(ToFieldMessages(cause));
      setFormError(ToMessage(cause, 'Could not save vitals'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="vis-section" aria-labelledby="vitals-heading">
      <h2 id="vitals-heading">Vitals</h2>
      {canWrite && open ? (
        <form onSubmit={(event) => void Submit(event)} noValidate>
          <Banner kind="info">
            The allowed ranges shown are configurable data-entry plausibility checks (placeholders pending clinical approval). They are not clinical guidance.
          </Banner>
          {formError ? <Banner kind="error">{formError}</Banner> : null}
          {errors._ ? <Banner kind="error">{errors._}</Banner> : null}
          <div className="vis-grid">
            {VITAL_FIELDS.map((field) => (
              <TextField
                key={field.name}
                label={`${field.label} (${field.unit})`}
                inputMode="decimal"
                value={values[field.name]}
                hint={`Allowed: ${ShowRange(field, detail.vitalsLimits[field.name])}`}
                error={errors[field.name]}
                onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
              />
            ))}
          </div>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Record vitals'}
          </Button>
        </form>
      ) : null}
      <DataTable columns={COLUMNS} rows={detail.vitals} RowKey={(row) => row.id} caption="Recorded vitals" emptyTitle="No vitals recorded yet" />
    </section>
  );
}
