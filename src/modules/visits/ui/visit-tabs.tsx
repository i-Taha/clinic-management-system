import { Link } from 'react-router-dom';
import { EmptyState, type TabDef } from '../../../shared/ui-kit';

/**
 * EXTENSION POINT for the Prescriptions and Labs tabs. RX owns those pages; the workspace only links to them with the
 * visit id as `?visitId=`. When RX ships, it reads `visitId` from the query string of its own pages. No VIS code change
 * is needed: edit `LINK_TABS` only to change the target paths. A tab shows only if the user holds `permission`.
 */
export interface LinkTab {
  id: string;
  label: string;
  permission: string;
  title: string;
  linkLabel: string;
  Href: (visitId: string) => string;
}

export const LINK_TABS: readonly LinkTab[] = [
  {
    id: 'prescriptions',
    label: 'Prescriptions',
    permission: 'rx.read',
    title: 'Prescriptions for this visit',
    linkLabel: 'Open prescriptions',
    Href: (visitId) => `/prescriptions?visitId=${encodeURIComponent(visitId)}`,
  },
  {
    id: 'labs',
    label: 'Labs',
    permission: 'lab.read',
    title: 'Lab orders for this visit',
    linkLabel: 'Open lab orders',
    Href: (visitId) => `/prescriptions/labs?visitId=${encodeURIComponent(visitId)}`,
  },
];

export function LinkTabDefs(permissions: readonly string[]): TabDef[] {
  return LINK_TABS.filter((tab) => permissions.includes(tab.permission)).map(({ id, label }) => ({ id, label }));
}

export function LinkTabPanel({ tab, visitId }: { tab: LinkTab; visitId: string }) {
  return (
    <section className="vis-section" aria-labelledby={`${tab.id}-heading`}>
      <h2 id={`${tab.id}-heading`}>{tab.label}</h2>
      <EmptyState title={tab.title} message="This area is provided by the Prescriptions and Labs module." />
      <Link className="cms-btn cms-btn--secondary" to={tab.Href(visitId)}>
        {tab.linkLabel}
      </Link>
    </section>
  );
}
