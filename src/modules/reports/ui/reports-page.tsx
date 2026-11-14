import { Link } from 'react-router-dom';
import { Banner, EmptyState, Skeleton } from '../../../shared/ui-kit';
import { GetCatalog } from './reports-api';
import { useLoad } from './use-load';

/** Reports the signed-in role may open (US-RPT-002..004). */
export function ReportsPage() {
  const catalog = useLoad(GetCatalog, 'catalog');
  return (
    <div className="rpt-page">
      <h1>Reports</h1>
      {catalog.error ? <Banner kind="error">{catalog.error}</Banner> : null}
      {!catalog.data && !catalog.error ? <Skeleton lines={3} /> : null}
      {catalog.data && catalog.data.length === 0 ? (
        <EmptyState title="No reports for your role" message="Ask an administrator if you need access." />
      ) : null}
      {catalog.data ? (
        <ul className="rpt-grid rpt-list">
          {catalog.data.map((entry) => (
            <li key={entry.name}>
              <Link className="rpt-card rpt-card--link" to={`/reports/${entry.name}`}>
                <span className="rpt-card__title">{entry.title}</span>
                <span className="rpt-card__desc">{entry.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
