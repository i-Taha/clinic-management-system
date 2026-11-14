import { useContext, useEffect, useState } from 'react';
import { ApiError, Banner, Button, SelectField, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import { LoadSchedule, SaveSchedule } from './apt-api';
import { ErrorText, TodayDate } from './format';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface RuleForm {
  key: number;
  weekday: string;
  startTime: string;
  endTime: string;
  slotMinutes: string;
  effectiveFrom: string;
  effectiveTo: string;
}

let nextKey = 1;

function NewRule(): RuleForm {
  nextKey += 1;
  return { key: nextKey, weekday: '1', startTime: '09:00', endTime: '17:00', slotMinutes: '15', effectiveFrom: TodayDate(), effectiveTo: '' };
}

/** Weekly availability editor for one doctor (Admin, schedules.manage). Saving replaces the weekly rules. */
export function ScheduleEditor({ doctorId }: { doctorId: string }) {
  const toast = useContext(ToastContext);
  const [rules, setRules] = useState<RuleForm[] | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRules(null);
    setErrors({});
    LoadSchedule(doctorId)
      .then((loaded) =>
        setRules(
          loaded.map((rule) => {
            nextKey += 1;
            return {
              key: nextKey,
              weekday: String(rule.weekday),
              startTime: rule.startTime,
              endTime: rule.endTime,
              slotMinutes: String(rule.slotMinutes),
              effectiveFrom: rule.effectiveFrom,
              effectiveTo: rule.effectiveTo ?? '',
            };
          }),
        ),
      )
      .catch((caught: unknown) => {
        setRules([]);
        setProblem(ErrorText(caught, 'Could not load the schedule.'));
      });
  }, [doctorId]);

  const update = (key: number, change: Partial<RuleForm>): void =>
    setRules((current) => (current ?? []).map((rule) => (rule.key === key ? { ...rule, ...change } : rule)));

  const save = async (): Promise<void> => {
    setBusy(true);
    setProblem(null);
    setErrors({});
    try {
      await SaveSchedule(
        doctorId,
        (rules ?? []).map((rule) => ({
          weekday: Number(rule.weekday),
          startTime: rule.startTime,
          endTime: rule.endTime,
          slotMinutes: Number(rule.slotMinutes),
          effectiveFrom: rule.effectiveFrom,
          effectiveTo: rule.effectiveTo === '' ? null : rule.effectiveTo,
        })),
      );
      toast.Show('Schedule saved', 'success');
    } catch (caught) {
      setProblem(ErrorText(caught, 'Could not save the schedule.'));
      if (caught instanceof ApiError && caught.fieldErrors) setErrors(caught.fieldErrors);
    } finally {
      setBusy(false);
    }
  };

  if (!rules) return <Skeleton lines={4} />;
  const fieldError = (index: number, field: string): string | undefined => errors[`rules.${index}.${field}`]?.[0];

  return (
    <section aria-labelledby="apt-weekly-heading">
      <h2 id="apt-weekly-heading">Weekly availability</h2>
      <p className="apt-muted">Times are clinic local time. Slot length defaults to the clinic setting (15 minutes).</p>
      {problem ? <Banner kind="error">{problem}</Banner> : null}
      {rules.length === 0 ? <p className="apt-muted">No availability yet: nobody can book this doctor.</p> : null}
      {rules.map((rule, index) => (
        <fieldset key={rule.key} className="apt-rule">
          <legend>Block {index + 1}</legend>
          <SelectField
            label="Day"
            value={rule.weekday}
            options={WEEKDAYS.map((day, value) => ({ value: String(value), label: day }))}
            onChange={(event) => update(rule.key, { weekday: event.target.value })}
          />
          <TextField label="From" type="time" value={rule.startTime} error={fieldError(index, 'startTime')} onChange={(event) => update(rule.key, { startTime: event.target.value })} />
          <TextField label="To" type="time" value={rule.endTime} error={fieldError(index, 'endTime')} onChange={(event) => update(rule.key, { endTime: event.target.value })} />
          <TextField label="Slot (minutes)" type="number" min={5} max={120} value={rule.slotMinutes} error={fieldError(index, 'slotMinutes')} onChange={(event) => update(rule.key, { slotMinutes: event.target.value })} />
          <TextField label="Effective from" type="date" value={rule.effectiveFrom} error={fieldError(index, 'effectiveFrom')} onChange={(event) => update(rule.key, { effectiveFrom: event.target.value })} />
          <TextField label="Effective to (optional)" type="date" value={rule.effectiveTo} error={fieldError(index, 'effectiveTo')} onChange={(event) => update(rule.key, { effectiveTo: event.target.value })} />
          <Button variant="ghost" onClick={() => setRules(rules.filter((entry) => entry.key !== rule.key))}>
            Remove block
          </Button>
        </fieldset>
      ))}
      <div className="apt-nav">
        <Button variant="secondary" onClick={() => setRules([...rules, NewRule()])}>
          Add block
        </Button>
        <Button disabled={busy} onClick={() => void save()}>
          Save schedule
        </Button>
      </div>
    </section>
  );
}
