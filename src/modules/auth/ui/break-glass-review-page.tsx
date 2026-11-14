import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ApiError,
  Badge,
  Banner,
  Button,
  DataTable,
  Modal,
  SelectField,
  Skeleton,
  TextField,
  api,
  type DataColumn,
} from '../../../shared/ui-kit';
import { FormatDate, type BreakGlassInfo } from './user-api';

const OUTCOMES = [
  { value: 'justified', label: 'Justified' },
  { value: 'not_justified', label: 'Not justified' },
  { value: 'escalated', label: 'Escalated' },
];

/** US-AUT-006: Admin review list of break-glass events. */
export function BreakGlassReviewPage() {
  const [filter, setFilter] = useState('false');
  const [events, setEvents] = useState<BreakGlassInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<BreakGlassInfo | null>(null);
  const [outcome, setOutcome] = useState('justified');
  const [note, setNote] = useState('');

  const Load = useCallback(async () => {
    setError(null);
    try {
      const query = filter ? `?reviewed=${filter}` : '';
      setEvents((await api.Get<BreakGlassInfo[]>(`/break-glass${query}`)).data);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not load events.');
      setEvents([]);
    }
  }, [filter]);

  useEffect(() => {
    void Load();
  }, [Load]);

  const Submit = async (): Promise<void> => {
    if (!reviewing) return;
    try {
      await api.Post(`/break-glass/${reviewing.id}/review`, { outcome, note: note.trim() || undefined });
      setReviewing(null);
      setNote('');
      await Load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save the review.');
      setReviewing(null);
    }
  };

  const columns: DataColumn<BreakGlassInfo>[] = [
    { key: 'user', header: 'User', Cell: (event) => event.userDisplayName },
    { key: 'patient', header: 'Patient ID', Cell: (event) => event.patientId },
    { key: 'started', header: 'Started', Cell: (event) => FormatDate(event.startedAt) },
    { key: 'reason', header: 'Reason', Cell: (event) => event.reason },
    {
      key: 'status',
      header: 'Review',
      Cell: (event) =>
        event.reviewedAt ? (
          <Badge kind={event.reviewOutcome === 'justified' ? 'success' : 'warning'}>
            {event.reviewOutcome?.replace('_', ' ')}
          </Badge>
        ) : (
          <Button variant="secondary" onClick={() => setReviewing(event)}>
            Review
          </Button>
        ),
    },
  ];

  return (
    <section className="aut-page" aria-labelledby="aut-bg-title">
      <div className="aut-page__header">
        <h1 id="aut-bg-title">Emergency access review</h1>
        <Link to="/users">Back to users</Link>
      </div>
      <Banner kind="info">
        Emergency access (break-glass) is disabled by default until the clinic decides what it may override
        (open question CQ-018). Historic events stay reviewable.
      </Banner>
      <SelectField
        label="Show"
        value={filter}
        options={[
          { value: 'false', label: 'Awaiting review' },
          { value: 'true', label: 'Reviewed' },
          { value: '', label: 'All' },
        ]}
        onChange={(event) => setFilter(event.target.value)}
      />
      {error ? <Banner kind="error">{error}</Banner> : null}
      {events === null ? (
        <Skeleton />
      ) : (
        <DataTable
          caption="Emergency access events"
          columns={columns}
          rows={events}
          RowKey={(event) => event.id}
          emptyTitle="No events"
          emptyMessage="Nothing to review."
        />
      )}
      {reviewing ? (
        <Modal
          title="Review emergency access"
          onClose={() => setReviewing(null)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setReviewing(null)}>
                Cancel
              </Button>
              <Button onClick={() => void Submit()}>Save review</Button>
            </>
          }
        >
          <p>
            {reviewing.userDisplayName} · patient {reviewing.patientId}: {reviewing.reason}
          </p>
          <SelectField
            label="Outcome"
            value={outcome}
            options={OUTCOMES}
            onChange={(e) => setOutcome(e.target.value)}
          />
          <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        </Modal>
      ) : null}
    </section>
  );
}
