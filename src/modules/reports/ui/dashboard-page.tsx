import { useEffect } from 'react';
import { Banner, Button, Skeleton } from '../../../shared/ui-kit';
import { FormatValue } from './format';
import { GetDashboard, type Widget } from './reports-api';
import { useLoad } from './use-load';

const REFRESH_MS = 30_000;

function WidgetCard({ widget }: { widget: Widget }) {
  return (
    <section className="rpt-card" aria-labelledby={`rpt-w-${widget.id}`}>
      <h2 className="rpt-card__title" id={`rpt-w-${widget.id}`}>
        {widget.title}
      </h2>
      {widget.available ? (
        <>
          <p className="rpt-card__value">{FormatValue(widget.value, widget.valueKind)}</p>
          {widget.items.length > 0 ? (
            <ul className="rpt-card__items">
              {widget.items.map((item) => (
                <li key={item.label}>
                  <span>{item.label}</span>
                  <strong>{FormatValue(item.value, item.kind)}</strong>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <p className="rpt-card__na">
          <strong>Not available</strong>
          <span>{widget.unavailableNote}</span>
        </p>
      )}
    </section>
  );
}

/** Role dashboard (US-RPT-001): cards refresh every 30 s, matching the server cache. */
export function DashboardPage() {
  const dashboard = useLoad(GetDashboard, 'dashboard');
  const { Reload } = dashboard;

  useEffect(() => {
    const timer = window.setInterval(Reload, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [Reload]);

  return (
    <div className="rpt-page">
      <div className="rpt-heading">
        <h1>Dashboard</h1>
        <div className="rpt-heading__meta cms-no-print">
          {dashboard.data ? <span>Updated {new Date(dashboard.data.generatedAt).toLocaleTimeString()}</span> : null}
          <Button variant="secondary" onClick={Reload} disabled={dashboard.loading}>
            Refresh
          </Button>
        </div>
      </div>
      {dashboard.error ? <Banner kind="error">{dashboard.error}</Banner> : null}
      {!dashboard.data && !dashboard.error ? <Skeleton lines={4} /> : null}
      {dashboard.data && dashboard.data.widgets.length === 0 ? (
        <Banner kind="info">There are no dashboard widgets for your role.</Banner>
      ) : null}
      {dashboard.data ? (
        <div className="rpt-grid">
          {dashboard.data.widgets.map((widget) => (
            <WidgetCard key={widget.id} widget={widget} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
