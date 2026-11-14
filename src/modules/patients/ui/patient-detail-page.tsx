import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, Badge, Banner, Button, Skeleton, Tabs, type TabDef } from '../../../shared/ui-kit';
import { ClinicalPanel } from './clinical-panel';
import { ConsentsPanel } from './consents-panel';
import { DeactivateDialog } from './deactivate-dialog';
import { HistoryPanel } from './history-panel';
import {
  LoadAllergies,
  LoadPatient,
  usePermissions,
  type AllergyListResult,
  type PatientDto,
} from './patient-api';
import { OverviewPanel } from './overview-panel';
import { PatientPaths } from './paths';

function AllergyBanner({ allergies }: { allergies: AllergyListResult | null }) {
  if (!allergies) return null;
  const active = allergies.items.filter((item) => item.status === 'active' && !item.isNoKnownAllergies);
  if (active.length > 0) {
    return (
      <Banner kind="warning" title="Allergies">
        {active.map((item) => item.allergen).join(', ')}
      </Banner>
    );
  }
  return allergies.allergyStatus === 'none_known' ? (
    <Banner kind="success">No known allergies (recorded)</Banner>
  ) : null;
}

function PatientHeader(props: {
  patient: PatientDto;
  Has: (permission: string) => boolean;
  onToggleActive: () => void;
}) {
  const { patient, Has, onToggleActive } = props;
  return (
    <div className="pat-page__header">
      <div>
        <h1>
          {patient.lastName}, {patient.firstName}
        </h1>
        <p className="pat-muted">
          {patient.mrn}{' '}
          {patient.isActive ? (
            <Badge kind="success">Active</Badge>
          ) : (
            <Badge kind="warning">Deactivated</Badge>
          )}{' '}
          {patient.view === 'masked' ? <Badge kind="info">Masked view</Badge> : null}
        </p>
      </div>
      <div className="pat-actions">
        {Has('patients.update') && patient.view === 'full' ? (
          <Link className="cms-btn pat-link-button" to={PatientPaths.edit(patient.id)}>
            Edit
          </Link>
        ) : null}
        {Has('patients.deactivate') ? (
          <Button variant={patient.isActive ? 'danger' : 'secondary'} onClick={onToggleActive}>
            {patient.isActive ? 'Deactivate' : 'Reactivate'}
          </Button>
        ) : null}
        <Link to={PatientPaths.list}>Back to list</Link>
      </div>
    </div>
  );
}

function PatientBanners({
  patient,
  allergies,
}: {
  patient: PatientDto;
  allergies: AllergyListResult | null;
}) {
  return (
    <>
      {patient.privacyNoticeAcknowledged ? null : (
        <Banner kind="info" title="Notice not acknowledged">
          No privacy notice acknowledgment is on file. Work is not blocked.
        </Banner>
      )}
      {patient.isActive ? null : (
        <Banner kind="warning" title="Deactivated patient">
          Hidden from default searches and cannot be booked. All data is preserved.
        </Banner>
      )}
      <AllergyBanner allergies={allergies} />
    </>
  );
}

/** Patient detail with tabs: Overview, Allergies & Conditions, Consents, History. */
export function PatientDetailPage() {
  const { id = '' } = useParams();
  const { Has } = usePermissions();
  const [patient, setPatient] = useState<PatientDto | null>(null);
  const [allergies, setAllergies] = useState<AllergyListResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('overview');
  const [dialog, setDialog] = useState(false);

  const reload = useCallback(async () => {
    try {
      setPatient(await LoadPatient(id));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not load the patient.');
    }
  }, [id]);

  const reloadAllergies = useCallback(async () => {
    if (!Has('allergies.read')) return;
    try {
      setAllergies(await LoadAllergies(id));
    } catch {
      setAllergies(null);
    }
  }, [id, Has]);

  useEffect(() => {
    void reload();
  }, [reload]);
  useEffect(() => {
    void reloadAllergies();
  }, [reloadAllergies]);

  if (error) {
    return (
      <Banner kind="error" title="Patient not available">
        {error} <Link to={PatientPaths.list}>Back to the patient list</Link>
      </Banner>
    );
  }
  if (!patient) return <Skeleton lines={6} />;

  const tabs: TabDef[] = [{ id: 'overview', label: 'Overview' }];
  if (Has('allergies.read')) tabs.push({ id: 'clinical', label: 'Allergies & Conditions' });
  if (Has('consents.manage')) tabs.push({ id: 'consents', label: 'Consents' });
  if (Has('patients.read_full')) tabs.push({ id: 'history', label: 'History' });
  const activeTab = tabs.some((item) => item.id === tab) ? tab : 'overview';

  return (
    <section className="pat-page">
      <PatientHeader patient={patient} Has={Has} onToggleActive={() => setDialog(true)} />
      <PatientBanners patient={patient} allergies={allergies} />
      <Tabs tabs={tabs} activeId={activeTab} onChange={setTab}>
        {activeTab === 'overview' ? <OverviewPanel patient={patient} /> : null}
        {activeTab === 'clinical' ? (
          <ClinicalPanel
            patientId={patient.id}
            canManage={Has('allergies.manage')}
            onChanged={() => void reloadAllergies()}
          />
        ) : null}
        {activeTab === 'consents' ? (
          <ConsentsPanel patientId={patient.id} onChanged={() => void reload()} />
        ) : null}
        {activeTab === 'history' ? <HistoryPanel patientId={patient.id} /> : null}
      </Tabs>
      {dialog ? (
        <DeactivateDialog
          patient={patient}
          onClose={() => setDialog(false)}
          onDone={(updated) => {
            setDialog(false);
            setPatient(updated);
          }}
        />
      ) : null}
    </section>
  );
}
