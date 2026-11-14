import { useId } from 'react';

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type WorkingHours = Record<DayKey, { open: string; close: string } | null>;

const DAYS: Array<{ key: DayKey; label: string }> = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

export interface WorkingHoursEditorProps {
  value: WorkingHours;
  onChange: (next: WorkingHours) => void;
  error?: string | undefined;
}

/** One row per weekday: closed checkbox + opening and closing time. */
export function WorkingHoursEditor({ value, onChange, error }: WorkingHoursEditorProps) {
  const id = useId();
  const Update = (day: DayKey, next: { open: string; close: string } | null): void =>
    onChange({ ...value, [day]: next });

  return (
    <fieldset className="set-hours" aria-describedby={error ? `${id}-error` : undefined}>
      <legend>Working hours</legend>
      {DAYS.map(({ key, label }) => {
        const hours = value[key];
        return (
          <div className="set-hours__row" key={key}>
            <span className="set-hours__day">{label}</span>
            <label>
              <input
                type="checkbox"
                checked={hours === null}
                onChange={(event) =>
                  Update(key, event.target.checked ? null : { open: '08:00', close: '17:00' })
                }
              />{' '}
              Closed
            </label>
            {hours ? (
              <>
                <label>
                  <span className="cms-visually-hidden">{label} opens</span>
                  <input
                    className="cms-input"
                    type="time"
                    value={hours.open}
                    onChange={(event) => Update(key, { ...hours, open: event.target.value })}
                  />
                </label>
                <span aria-hidden="true">to</span>
                <label>
                  <span className="cms-visually-hidden">{label} closes</span>
                  <input
                    className="cms-input"
                    type="time"
                    value={hours.close}
                    onChange={(event) => Update(key, { ...hours, close: event.target.value })}
                  />
                </label>
              </>
            ) : null}
          </div>
        );
      })}
      {error ? (
        <span id={`${id}-error`} className="cms-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </fieldset>
  );
}
