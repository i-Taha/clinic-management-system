import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  api,
  ApiError,
  Badge,
  Banner,
  Button,
  ConfirmDialog,
  EmptyState,
  SelectField,
  Skeleton,
  TextField,
} from '../../../shared/ui-kit';
import {
  LoadAllergies,
  LoadConditions,
  type AllergyDto,
  type AllergyListResult,
  type ConditionDto,
} from './patient-api';

const SEVERITY_OPTIONS = [
  { value: 'unknown', label: 'Unknown' },
  { value: 'mild', label: 'Mild' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'severe', label: 'Severe' },
];

interface PanelProps {
  patientId: string;
  canManage: boolean;
  /** Called after a change so the header banner can refresh. */
  onChanged: () => void;
}

function Problem({ caught }: { caught: unknown }) {
  return (
    <Banner kind="error">{caught instanceof ApiError ? caught.message : 'Something went wrong.'}</Banner>
  );
}

function AllergySection({ patientId, canManage, onChanged }: PanelProps) {
  const [data, setData] = useState<AllergyListResult | null>(null);
  const [problem, setProblem] = useState<unknown>(null);
  const [allergen, setAllergen] = useState('');
  const [reaction, setReaction] = useState('');
  const [severity, setSeverity] = useState('unknown');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [removing, setRemoving] = useState<AllergyDto | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await LoadAllergies(patientId));
    } catch (caught) {
      setProblem(caught);
    }
  }, [patientId]);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<unknown>): Promise<void> => {
    setProblem(null);
    setFieldErrors({});
    try {
      await action();
      await load();
      onChanged();
    } catch (caught) {
      if (caught instanceof ApiError && caught.fieldErrors) setFieldErrors(caught.fieldErrors);
      else setProblem(caught);
    }
  };

  const add = (event: FormEvent): void => {
    event.preventDefault();
    void run(async () => {
      await api.Post(`/patients/${patientId}/allergies`, { allergen, reaction, severity });
      setAllergen('');
      setReaction('');
    });
  };

  if (!data) return problem ? <Problem caught={problem} /> : <Skeleton lines={3} />;
  const active = data.items.filter((item) => item.status === 'active');
  return (
    <div>
      <h2>Allergies</h2>
      {data.allergyStatus === 'none_known' ? (
        <Banner kind="success">No known allergies (recorded)</Banner>
      ) : null}
      {data.allergyStatus === 'unknown' ? (
        <Banner kind="info">Allergy status not recorded yet.</Banner>
      ) : null}
      {problem ? <Problem caught={problem} /> : null}
      {active.length === 0 ? (
        <EmptyState title="No active allergies" />
      ) : (
        <ul className="pat-list">
          {active.map((item) => (
            <li key={item.id}>
              <strong>{item.isNoKnownAllergies ? 'No known allergies' : item.allergen}</strong>
              {item.isNoKnownAllergies ? null : (
                <>
                  {' '}
                  <Badge kind={item.severity === 'severe' ? 'danger' : 'neutral'}>{item.severity}</Badge>
                  {item.reaction ? ` - ${item.reaction}` : ''}
                </>
              )}
              {canManage ? (
                <Button variant="ghost" onClick={() => setRemoving(item)}>
                  Remove
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {canManage ? (
        <form className="pat-inline-form" onSubmit={add}>
          <TextField
            label="Substance *"
            value={allergen}
            onChange={(event) => setAllergen(event.target.value)}
            error={fieldErrors.allergen?.[0]}
          />
          <TextField
            label="Reaction"
            value={reaction}
            onChange={(event) => setReaction(event.target.value)}
            error={fieldErrors.reaction?.[0]}
          />
          <SelectField
            label="Severity"
            options={SEVERITY_OPTIONS}
            value={severity}
            onChange={(event) => setSeverity(event.target.value)}
          />
          <Button type="submit">Add allergy</Button>
          <Button
            variant="secondary"
            disabled={data.allergyStatus === 'recorded' || data.allergyStatus === 'none_known'}
            onClick={() =>
              void run(() => api.Post(`/patients/${patientId}/allergies`, { noKnownAllergies: true }))
            }
          >
            Mark &quot;No known allergies&quot;
          </Button>
        </form>
      ) : null}
      <p className="pat-muted">
        Free text entered by clinicians. This screen does not check drug interactions or give clinical advice.
      </p>
      {removing ? (
        <ConfirmDialog
          title="Remove allergy"
          message="This marks the entry as resolved. It stays in the record history."
          confirmLabel="Remove"
          destructive
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const target = removing;
            setRemoving(null);
            void run(() =>
              api.Patch(`/patients/${patientId}/allergies/${target.id}`, { status: 'resolved' }),
            );
          }}
        />
      ) : null}
    </div>
  );
}

function ConditionSection({ patientId, canManage, onChanged }: PanelProps) {
  const [items, setItems] = useState<ConditionDto[] | null>(null);
  const [problem, setProblem] = useState<unknown>(null);
  const [condition, setCondition] = useState('');
  const [onsetYear, setOnsetYear] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const load = useCallback(async () => {
    try {
      setItems(await LoadConditions(patientId));
    } catch (caught) {
      setProblem(caught);
    }
  }, [patientId]);
  useEffect(() => {
    void load();
  }, [load]);

  const add = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setProblem(null);
    setFieldErrors({});
    try {
      const body: Record<string, unknown> = { condition };
      if (onsetYear.trim() !== '') body.onsetYear = Number(onsetYear);
      await api.Post(`/patients/${patientId}/conditions`, body);
      setCondition('');
      setOnsetYear('');
      await load();
      onChanged();
    } catch (caught) {
      if (caught instanceof ApiError && caught.fieldErrors) setFieldErrors(caught.fieldErrors);
      else setProblem(caught);
    }
  };

  const resolve = async (item: ConditionDto): Promise<void> => {
    try {
      await api.Patch(`/patients/${patientId}/conditions/${item.id}`, {
        status: item.status === 'active' ? 'resolved' : 'active',
      });
      await load();
    } catch (caught) {
      setProblem(caught);
    }
  };

  if (!items) return problem ? <Problem caught={problem} /> : <Skeleton lines={3} />;
  return (
    <div>
      <h2>Chronic conditions</h2>
      {problem ? <Problem caught={problem} /> : null}
      {items.length === 0 ? (
        <EmptyState title="No conditions recorded" />
      ) : (
        <ul className="pat-list">
          {items.map((item) => (
            <li key={item.id}>
              <strong>{item.condition}</strong> {item.onsetYear ? `(since ${item.onsetYear})` : ''}{' '}
              <Badge kind={item.status === 'active' ? 'info' : 'neutral'}>{item.status}</Badge>
              {canManage ? (
                <Button variant="ghost" onClick={() => void resolve(item)}>
                  {item.status === 'active' ? 'Mark resolved' : 'Reactivate'}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {canManage ? (
        <form className="pat-inline-form" onSubmit={(event) => void add(event)}>
          <TextField
            label="Condition *"
            value={condition}
            onChange={(event) => setCondition(event.target.value)}
            error={fieldErrors.condition?.[0]}
          />
          <TextField
            label="Onset year"
            inputMode="numeric"
            value={onsetYear}
            onChange={(event) => setOnsetYear(event.target.value)}
            error={fieldErrors.onsetYear?.[0]}
          />
          <Button type="submit">Add condition</Button>
        </form>
      ) : null}
    </div>
  );
}

/** "Allergies & Conditions" tab (US-PAT-005). Read needs allergies.read, edits need allergies.manage. */
export function ClinicalPanel(props: PanelProps) {
  return (
    <div className="pat-panel">
      <AllergySection {...props} />
      <ConditionSection {...props} />
    </div>
  );
}
