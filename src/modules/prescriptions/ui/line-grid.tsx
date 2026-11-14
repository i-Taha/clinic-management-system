import { Button } from '../../../shared/ui-kit';

export interface EditableLine {
  key: string;
  itemId?: string;
  drugName: string;
  dose: string;
  frequency: string;
  durationDays: string;
  quantity: string;
  instructions: string;
}

export type LineField = 'dose' | 'frequency' | 'durationDays' | 'quantity' | 'instructions';

interface LineGridProps {
  lines: EditableLine[];
  errors: Record<string, string>;
  onChange: (index: number, field: LineField, value: string) => void;
  onRemove: (index: number) => void;
}

const FIELDS: Array<{ field: LineField; label: string; numeric: boolean }> = [
  { field: 'dose', label: 'Dose', numeric: false },
  { field: 'frequency', label: 'Frequency', numeric: false },
  { field: 'durationDays', label: 'Days', numeric: true },
  { field: 'quantity', label: 'Quantity', numeric: true },
  { field: 'instructions', label: 'Instructions', numeric: false },
];

/** Editable prescription lines. Every input has a label for screen readers; errors are announced next to the field. */
export function LineGrid({ lines, errors, onChange, onRemove }: LineGridProps) {
  return (
    <div className="cms-table-wrap">
      <table className="cms-table rx-grid">
        <caption className="rx-sr-only">Prescription lines</caption>
        <thead>
          <tr>
            <th scope="col">Drug</th>
            {FIELDS.map(({ field, label }) => (
              <th scope="col" key={field}>{label}</th>
            ))}
            <th scope="col"><span className="rx-sr-only">Remove</span></th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={line.key}>
              <td>
                {line.drugName}
                {line.itemId ? null : <span className="rx-muted"> (free text, not dispensable from stock)</span>}
              </td>
              {FIELDS.map(({ field, label, numeric }) => {
                const error = errors[`${index}.${field}`];
                return (
                  <td key={field}>
                    <input
                      className="cms-input"
                      aria-label={`${label} for line ${index + 1}`}
                      aria-invalid={error ? true : undefined}
                      inputMode={numeric ? 'numeric' : undefined}
                      value={line[field]}
                      onChange={(event) => onChange(index, field, event.target.value)}
                    />
                    {error ? <span className="rx-error" role="alert">{error}</span> : null}
                  </td>
                );
              })}
              <td>
                <Button variant="ghost" aria-label={`Remove line ${index + 1}`} onClick={() => onRemove(index)}>
                  Remove
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
