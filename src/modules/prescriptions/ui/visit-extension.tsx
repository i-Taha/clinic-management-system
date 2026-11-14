import { Link } from 'react-router-dom';
import { LabsPanel } from './labs-panel';
import { PrescriptionsPanel } from './prescriptions-panel';
import { usePermissions } from './rx-api';
import './rx.css';

/**
 * VISIT EXTENSION for the visit workspace (VIS). Embed `<VisitPrescriptionsTab visitId={id} />` as the Prescriptions tab
 * and `<VisitLabsTab visitId={id} />` as the Labs tab. Both render nothing sensitive without the matching permission
 * (rx.read / lab.read); the server enforces access regardless. Until VIS embeds them, its tabs link to
 * `/prescriptions?visitId=` and `/prescriptions/labs?visitId=`, which show the same content.
 */
export function VisitPrescriptionsTab({ visitId }: { visitId: string }) {
  const { Has } = usePermissions();
  return (
    <section className="rx-page" aria-labelledby="rx-visit-heading">
      <h2 id="rx-visit-heading">Prescriptions</h2>
      <PrescriptionsPanel visitId={visitId} />
      {Has('rx.write') ? (
        <Link className="cms-btn" to={`/prescriptions/new?visitId=${encodeURIComponent(visitId)}`}>New prescription</Link>
      ) : null}
    </section>
  );
}

export function VisitLabsTab({ visitId }: { visitId: string }) {
  return (
    <section className="rx-page" aria-labelledby="rx-labs-heading">
      <h2 id="rx-labs-heading">Labs</h2>
      <LabsPanel visitId={visitId} />
    </section>
  );
}
