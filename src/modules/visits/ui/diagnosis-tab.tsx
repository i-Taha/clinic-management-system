import { useContext, useState, type FormEvent } from 'react';
import { Badge, Banner, Button, ConfirmDialog, DataTable, TextField, ToastContext, type DataColumn } from '../../../shared/ui-kit';
import { ToFieldMessages, ToMessage } from './form-errors';
import {
  AddDiagnosis,
  RemoveDiagnosis,
  SearchIcd10,
  SetPrimaryDiagnosis,
  type Diagnosis,
  type Icd10Entry,
  type VisitDetail,
} from './vis-api';

interface DiagnosisTabProps {
  detail: VisitDetail;
  canWrite: boolean;
  onChanged: () => void;
}

/** Search box and result list over the local ICD-10 subset; only listed codes can be chosen. */
function SearchPanel({ onAdd }: { onAdd: (entry: Icd10Entry) => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Icd10Entry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function Search(event: FormEvent): Promise<void> {
    event.preventDefault();
    setError(null);
    try {
      setResults(await SearchIcd10(query));
    } catch (cause) {
      setError(ToMessage(cause, 'Search failed'));
    }
  }

  return (
    <div className="vis-search">
      <Banner kind="warning">
        The code list in this installation is a SAMPLE, not an official ICD-10 list. An approved list must be imported before clinical use.
      </Banner>
      <form onSubmit={(event) => void Search(event)} className="vis-inline-form">
        <TextField label="Search by code or text" value={query} onChange={(event) => setQuery(event.target.value)} />
        <Button type="submit">Search</Button>
      </form>
      {error ? <Banner kind="error">{error}</Banner> : null}
      {results?.length === 0 ? <p className="vis-muted">No matching code in the local list.</p> : null}
      {results && results.length > 0 ? (
        <ul className="vis-results" aria-label="Search results">
          {results.map((entry) => (
            <li key={entry.code}>
              <span>
                <strong>{entry.code}</strong> {entry.description}
              </span>
              <Button variant="secondary" onClick={() => onAdd(entry)}>
                Add
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** US-VIS-002: search the local ICD-10 subset, add diagnoses, pick the primary one. Only list codes can be chosen. */
export function DiagnosisTab({ detail, canWrite, onChanged }: DiagnosisTabProps) {
  const toast = useContext(ToastContext);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Diagnosis | null>(null);
  const editable = canWrite && detail.visit.status === 'open';
  const visitId = detail.visit.id;

  async function Run(action: () => Promise<unknown>, done: string): Promise<void> {
    setError(null);
    try {
      await action();
      toast.Show(done, 'success');
      onChanged();
    } catch (cause) {
      setError(ToFieldMessages(cause).icd10Code ?? ToMessage(cause, 'Could not save'));
    }
  }

  const columns: DataColumn<Diagnosis>[] = [
    { key: 'code', header: 'Code', Cell: (row) => row.icd10Code },
    { key: 'description', header: 'Description', Cell: (row) => row.description },
    { key: 'primary', header: 'Primary', Cell: (row) => (row.isPrimary ? <Badge kind="info">Primary</Badge> : '') },
    {
      key: 'actions',
      header: 'Actions',
      Cell: (row) =>
        editable ? (
          <span className="vis-row-actions">
            {row.isPrimary ? null : (
              <Button variant="secondary" onClick={() => void Run(() => SetPrimaryDiagnosis(visitId, row.id), 'Primary diagnosis set')}>
                Make primary
              </Button>
            )}
            <Button variant="danger" onClick={() => setRemoving(row)}>
              Remove
            </Button>
          </span>
        ) : (
          ''
        ),
    },
  ];

  return (
    <section className="vis-section" aria-labelledby="dx-heading">
      <h2 id="dx-heading">Diagnosis</h2>
      {editable ? <SearchPanel onAdd={(entry) => void Run(() => AddDiagnosis(visitId, { icd10Code: entry.code, isPrimary: detail.diagnoses.length === 0 }), 'Diagnosis added')} /> : null}
      {error ? <Banner kind="error">{error}</Banner> : null}
      <DataTable columns={columns} rows={detail.diagnoses} RowKey={(row) => row.id} caption="Diagnoses of this visit" emptyTitle="No diagnoses yet" />
      {removing ? (
        <ConfirmDialog
          title="Remove diagnosis"
          message={`Remove ${removing.icd10Code} from this visit?`}
          confirmLabel="Remove"
          destructive
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const target = removing;
            setRemoving(null);
            void Run(() => RemoveDiagnosis(visitId, target.id), 'Diagnosis removed');
          }}
        />
      ) : null}
    </section>
  );
}
