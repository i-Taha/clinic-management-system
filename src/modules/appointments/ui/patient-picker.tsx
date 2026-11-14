import { useState, type FormEvent } from 'react';
import { ApiError, Banner, Button, TextField } from '../../../shared/ui-kit';
import { SearchPatients, type PatientHit } from './apt-api';

export interface PatientPickerProps {
  selected: PatientHit | null;
  onSelect: (patient: PatientHit | null) => void;
  error?: string;
}

/**
 * Patient search for booking and walk-ins. Calls the PAT HTTP API (GET /patients), so masking and audit of patient
 * reads stay with PAT. Needs patients.read (all appointment roles have it).
 */
export function PatientPicker({ selected, onSelect, error }: PatientPickerProps) {
  const [text, setText] = useState('');
  const [hits, setHits] = useState<PatientHit[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const search = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setProblem(null);
    setBusy(true);
    try {
      setHits(await SearchPatients(text));
    } catch (caught) {
      setHits(null);
      const fieldHint = caught instanceof ApiError ? caught.fieldErrors?.q?.[0] : undefined;
      setProblem(fieldHint ?? (caught instanceof ApiError ? caught.message : 'Patient search failed.'));
    } finally {
      setBusy(false);
    }
  };

  if (selected) {
    return (
      <div className="apt-picked" role="group" aria-label="Selected patient">
        <span>
          <strong>
            {selected.lastName}, {selected.firstName}
          </strong>{' '}
          <span className="apt-muted">{selected.mrn}</span>
        </span>
        <Button variant="ghost" onClick={() => onSelect(null)}>
          Change patient
        </Button>
      </div>
    );
  }

  return (
    <div className="apt-picker">
      <form className="apt-picker__form" onSubmit={(event) => void search(event)} role="search" aria-label="Find patient">
        <TextField
          label="Find patient"
          hint="Last name (3+ letters), MRN, phone or date of birth"
          value={text}
          error={error}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" disabled={busy || text.trim() === ''}>
          Search
        </Button>
      </form>
      {problem ? <Banner kind="error">{problem}</Banner> : null}
      {hits && hits.length === 0 ? <p className="apt-muted">No active patients match.</p> : null}
      {hits && hits.length > 0 ? (
        <ul className="apt-hits" aria-label="Matching patients">
          {hits.map((hit) => (
            <li key={hit.id}>
              <button type="button" className="apt-hit" onClick={() => onSelect(hit)}>
                <strong>
                  {hit.lastName}, {hit.firstName}
                </strong>
                <span className="apt-muted">
                  {hit.mrn}
                  {hit.birthDate ? ` - born ${hit.birthDate}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
