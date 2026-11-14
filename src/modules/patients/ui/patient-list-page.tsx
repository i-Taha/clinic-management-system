import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ApiError,
  Badge,
  Banner,
  Button,
  DataTable,
  SelectField,
  Skeleton,
  TextField,
  type DataColumn,
} from '../../../shared/ui-kit';
import { PatientPaths } from './paths';
import { ListPatients, usePermissions, type PatientDto, type PatientPageResult } from './patient-api';

const ACTIVE_OPTIONS = [
  { value: 'true', label: 'Active patients' },
  { value: 'false', label: 'Deactivated patients' },
  { value: 'all', label: 'All patients' },
];

const COLUMNS: Array<DataColumn<PatientDto>> = [
  { key: 'mrn', header: 'MRN', Cell: (row) => <Link to={PatientPaths.detail(row.id)}>{row.mrn}</Link> },
  { key: 'name', header: 'Name', Cell: (row) => `${row.lastName}, ${row.firstName}` },
  { key: 'dob', header: 'Date of birth / age', Cell: (row) => row.birthDate ?? `Age ${row.ageBand ?? ''}` },
  { key: 'phone', header: 'Phone', Cell: (row) => row.phone ?? '' },
  {
    key: 'status',
    header: 'Status',
    Cell: (row) => (
      <>
        {row.isActive ? <Badge kind="success">Active</Badge> : <Badge kind="warning">Deactivated</Badge>}{' '}
        {row.privacyNoticeAcknowledged ? null : <Badge kind="info">Notice not acknowledged</Badge>}
      </>
    ),
  },
];

/** Patient list with search (name prefix of 3+ letters, MRN, phone or date of birth). */
export function PatientListPage() {
  const { Has } = usePermissions();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('true');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PatientPageResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | undefined>();

  const load = useCallback(async () => {
    setError(null);
    setHint(undefined);
    try {
      setResult(await ListPatients(query, active, page));
    } catch (caught) {
      setResult(null);
      if (caught instanceof ApiError && caught.fieldErrors?.q) setHint(caught.fieldErrors.q[0]);
      else setError(caught instanceof ApiError ? caught.message : 'Could not load patients.');
    }
  }, [query, active, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    setPage(1);
    setQuery(text);
  };

  const pages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;

  return (
    <section className="pat-page">
      <div className="pat-page__header">
        <h1>Patients</h1>
        {Has('patients.create') ? (
          <Link className="cms-btn pat-link-button" to={PatientPaths.register}>
            Register patient
          </Link>
        ) : null}
      </div>
      <form className="pat-search" onSubmit={submit} role="search" aria-label="Search patients">
        <TextField
          label="Search"
          hint="Last name (3+ letters), MRN, phone or date of birth"
          value={text}
          error={hint}
          onChange={(event) => setText(event.target.value)}
        />
        <SelectField
          label="Show"
          options={ACTIVE_OPTIONS}
          value={active}
          onChange={(event) => {
            setPage(1);
            setActive(event.target.value);
          }}
        />
        <Button type="submit">Search</Button>
      </form>
      {error ? <Banner kind="error">{error}</Banner> : null}
      {!result && !error && !hint ? <Skeleton lines={5} /> : null}
      {result ? (
        <>
          <p className="pat-muted" aria-live="polite">
            {result.total} patient{result.total === 1 ? '' : 's'} found
          </p>
          <DataTable
            caption="Patients"
            columns={COLUMNS}
            rows={result.items}
            RowKey={(row) => row.id}
            emptyTitle="No patients found"
            emptyMessage={
              query ? 'Try a different name, MRN, phone or date of birth.' : 'No patients are registered yet.'
            }
          />
          <nav className="pat-pager" aria-label="Pagination">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <span>
              Page {page} of {pages}
            </span>
            <Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </nav>
        </>
      ) : null}
    </section>
  );
}
