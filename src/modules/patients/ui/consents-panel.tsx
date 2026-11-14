import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  api,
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
import { LoadConsents, LoadPrivacyNotice, type ConsentDto, type PrivacyNoticeInfo } from './patient-api';

const METHOD_OPTIONS = [
  { value: 'in_person', label: 'In person' },
  { value: 'written', label: 'Written' },
  { value: 'electronic', label: 'Electronic' },
];

const TYPE_LABELS = new Map([
  ['privacy_notice', 'Privacy notice'],
  ['treatment', 'Treatment'],
  ['data_sharing', 'Data sharing'],
]);

/** "Consents" tab (US-PAT-007): who acknowledged which notice version, when, and how. Needs consents.manage. */
export function ConsentsPanel({ patientId, onChanged }: { patientId: string; onChanged: () => void }) {
  const [items, setItems] = useState<ConsentDto[] | null>(null);
  const [notice, setNotice] = useState<PrivacyNoticeInfo | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [version, setVersion] = useState('');
  const [method, setMethod] = useState('in_person');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const load = useCallback(async () => {
    try {
      setItems(await LoadConsents(patientId));
    } catch (caught) {
      setProblem(caught instanceof ApiError ? caught.message : 'Could not load consents.');
    }
  }, [patientId]);

  useEffect(() => {
    void load();
    LoadPrivacyNotice()
      .then((info) => {
        setNotice(info);
        setVersion((current) => current || info.version);
      })
      .catch(() => setNotice(null));
  }, [load]);

  const record = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setProblem(null);
    setFieldErrors({});
    try {
      await api.Post(`/patients/${patientId}/consents`, {
        consentType: 'privacy_notice',
        documentVersion: version.trim(),
        method,
      });
      await load();
      onChanged();
    } catch (caught) {
      if (caught instanceof ApiError && caught.fieldErrors) setFieldErrors(caught.fieldErrors);
      else setProblem(caught instanceof ApiError ? caught.message : 'Could not record the acknowledgment.');
    }
  };

  const revoke = async (item: ConsentDto): Promise<void> => {
    try {
      await api.Post(`/patients/${patientId}/consents/${item.id}/revoke`, {});
      await load();
      onChanged();
    } catch (caught) {
      setProblem(caught instanceof ApiError ? caught.message : 'Could not revoke.');
    }
  };

  const columns: Array<DataColumn<ConsentDto>> = [
    { key: 'type', header: 'Type', Cell: (row) => TYPE_LABELS.get(row.consentType) ?? row.consentType },
    { key: 'version', header: 'Notice version', Cell: (row) => row.documentVersion },
    { key: 'when', header: 'Acknowledged', Cell: (row) => new Date(row.acknowledgedAt).toLocaleString() },
    { key: 'by', header: 'Recorded by (user id)', Cell: (row) => row.recordedBy },
    { key: 'how', header: 'Method', Cell: (row) => row.method.replace('_', ' ') },
    {
      key: 'status',
      header: 'Status',
      Cell: (row) =>
        row.revokedAt ? (
          <Badge kind="warning">Revoked</Badge>
        ) : (
          <>
            <Badge kind="success">On file</Badge>{' '}
            <Button variant="ghost" onClick={() => void revoke(row)}>
              Revoke
            </Button>
          </>
        ),
    },
  ];

  return (
    <div className="pat-panel">
      <h2>Privacy notice acknowledgment</h2>
      {notice && !notice.configured ? (
        <Banner kind="info" title="Notice text not configured">
          The clinic supplies and approves its own privacy notice text (settings: patients.privacyNotice.*).
          Nothing is pre-filled.
        </Banner>
      ) : null}
      {notice?.configured ? <p className="pat-notice-text">{notice.text}</p> : null}
      {problem ? <Banner kind="error">{problem}</Banner> : null}
      {items ? (
        <DataTable
          caption="Consents"
          columns={columns}
          rows={items}
          RowKey={(row) => row.id}
          emptyTitle="No acknowledgment on file"
          emptyMessage="Record it below once the patient has received the notice."
        />
      ) : (
        <Skeleton lines={3} />
      )}
      <form className="pat-inline-form" onSubmit={(event) => void record(event)}>
        <TextField
          label="Notice version *"
          value={version}
          onChange={(event) => setVersion(event.target.value)}
          error={fieldErrors.documentVersion?.[0]}
        />
        <SelectField
          label="Method"
          options={METHOD_OPTIONS}
          value={method}
          onChange={(event) => setMethod(event.target.value)}
        />
        <Button type="submit">Record acknowledgment</Button>
      </form>
    </div>
  );
}
