import { useEffect, useState } from 'react';
import { ApiError, Banner, DataTable, Skeleton, type DataColumn } from '../../../shared/ui-kit';
import { LoadHistory, type HistoryEntryDto } from './patient-api';

const FIELD_LABELS: Record<string, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  birthDate: 'Date of birth',
  sex: 'Sex',
  phone: 'Phone',
  email: 'Email',
  address: 'Address',
  city: 'City',
  state: 'State',
  postalCode: 'ZIP code',
  emergencyContactName: 'Emergency contact name',
  emergencyContactPhone: 'Emergency contact phone',
  bloodGroup: 'Blood group',
  notes: 'Notes',
  isActive: 'Active status',
  duplicateOverride: 'Registered despite possible duplicate',
};

const COLUMNS: Array<DataColumn<HistoryEntryDto>> = [
  { key: 'when', header: 'When', Cell: (row) => new Date(row.changedAt).toLocaleString() },
  { key: 'who', header: 'Changed by (user id)', Cell: (row) => row.changedBy },
  { key: 'field', header: 'Field', Cell: (row) => FIELD_LABELS[row.fieldName] ?? row.fieldName },
  { key: 'reason', header: 'Reason', Cell: (row) => row.reason ?? '' },
];

/** "History" tab (US-PAT-003): who changed which field and when. Values are intentionally never stored or shown. */
export function HistoryPanel({ patientId }: { patientId: string }) {
  const [items, setItems] = useState<HistoryEntryDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    LoadHistory(patientId)
      .then(setItems)
      .catch((caught: unknown) =>
        setError(caught instanceof ApiError ? caught.message : 'Could not load the history.'),
      );
  }, [patientId]);

  if (error) return <Banner kind="error">{error}</Banner>;
  if (!items) return <Skeleton lines={4} />;
  return (
    <div className="pat-panel">
      <h2>Change history</h2>
      <p className="pat-muted">
        Shows which fields were changed, by whom and when. Old and new values are not kept here.
      </p>
      <DataTable
        caption="Change history"
        columns={COLUMNS}
        rows={items}
        RowKey={(row) => row.id}
        emptyTitle="No changes recorded"
        emptyMessage="This record has not been edited since registration."
      />
    </div>
  );
}
