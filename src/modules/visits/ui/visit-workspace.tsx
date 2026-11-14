import { useContext, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Banner, Button, ConfirmDialog, Skeleton, Tabs, ToastContext, type TabDef } from '../../../shared/ui-kit';
import { DiagnosisTab } from './diagnosis-tab';
import { ExamTab } from './exam-tab';
import { ToMessage } from './form-errors';
import { NotesTab } from './notes-tab';
import { PatientBanner } from './patient-banner';
import { useLoad } from './use-load';
import { CompleteVisit, GetMe, GetVisit, type CurrentUser, type VisitDetail } from './vis-api';
import { LINK_TABS, LinkTabDefs, LinkTabPanel } from './visit-tabs';
import { VitalsTab } from './vitals-tab';

const CORE_TABS: TabDef[] = [
  { id: 'vitals', label: 'Vitals' },
  { id: 'exam', label: 'History & Exam' },
  { id: 'diagnosis', label: 'Diagnosis' },
  { id: 'notes', label: 'Notes' },
];

function ActiveTab({ tab, detail, user, onChanged }: { tab: string; detail: VisitDetail; user: CurrentUser; onChanged: () => void }) {
  const can = (permission: string) => user.permissions.includes(permission);
  if (tab === 'vitals') return <VitalsTab detail={detail} canWrite={can('vitals.write')} onSaved={onChanged} />;
  if (tab === 'exam') return <ExamTab key={detail.visit.updatedAt} visit={detail.visit} canWrite={can('visits.write')} onSaved={onChanged} />;
  if (tab === 'diagnosis') return <DiagnosisTab detail={detail} canWrite={can('diagnoses.write')} onChanged={onChanged} />;
  if (tab === 'notes') return <NotesTab detail={detail} user={user} onChanged={onChanged} />;
  const linkTab = LINK_TABS.find((entry) => entry.id === tab);
  return linkTab ? <LinkTabPanel tab={linkTab} visitId={detail.visit.id} /> : null;
}

/** Visit workspace: patient banner with allergies, tabs, and completing the visit. Route `/visits/:visitId`. */
export function VisitWorkspace() {
  const { visitId = '' } = useParams();
  const detail = useLoad(() => GetVisit(visitId), visitId);
  const me = useLoad(GetMe, 'me');
  const toast = useContext(ToastContext);
  const [tab, setTab] = useState('vitals');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (detail.error) return <Banner kind="error">{detail.error}</Banner>;
  if (me.error) return <Banner kind="error">{me.error}</Banner>;
  if (!detail.data || !me.data) return <Skeleton lines={6} />;
  const { data, Reload } = detail;
  const user = me.data;

  async function Complete(): Promise<void> {
    setConfirming(false);
    try {
      await CompleteVisit(visitId);
      toast.Show('Visit completed', 'success');
      setError(null);
      Reload();
    } catch (cause) {
      setError(ToMessage(cause, 'Could not complete the visit'));
    }
  }

  return (
    <div className="vis-page">
      <PatientBanner visit={data.visit} banner={data.patient} />
      {error ? <Banner kind="error">{error}</Banner> : null}
      <Tabs tabs={[...CORE_TABS, ...LinkTabDefs(user.permissions)]} activeId={tab} onChange={setTab}>
        <ActiveTab tab={tab} detail={data} user={user} onChanged={Reload} />
      </Tabs>
      {data.visit.status === 'open' && user.permissions.includes('visits.write') ? (
        <div className="vis-complete">
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            Complete visit
          </Button>
        </div>
      ) : null}
      {confirming ? (
        <ConfirmDialog
          title="Complete this visit?"
          message="Completing the visit locks vitals, diagnoses and visit details. Unsigned notes can still be signed afterwards."
          confirmLabel="Complete visit"
          onCancel={() => setConfirming(false)}
          onConfirm={() => void Complete()}
        />
      ) : null}
    </div>
  );
}
