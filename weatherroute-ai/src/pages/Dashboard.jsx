import { Link } from 'react-router-dom';
import { ArrowRight, CloudLightning, CloudSun, GitCompareArrows, MapPinned, Route, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useRoutes } from '../context/RouteContext.jsx';
import { Card, ModeBadge, RiskBadge } from '../components/common/ui.jsx';
import { RiskDonut, sumMiles } from '../components/analytics/charts.jsx';
import { activeAlerts } from '../components/dashboard/alerts.js';
import { formatDate, formatDuration } from '../utils/timeCalculator.js';

const ACTIONS = [
  { to: '/plan', icon: Route, label: 'Plan New Route', hint: 'Analyze three alternatives' },
  { to: '/forecast', icon: CloudSun, label: 'View Weather Forecast', hint: '48-hour corridor heatmap' },
  { to: '/compare', icon: GitCompareArrows, label: 'Compare Routes', hint: 'Side-by-side risk review' },
];

export default function Dashboard() {
  const { plan, history, loading } = useRoutes();
  const best = plan?.routes.find((r) => r.id === plan.recommendation?.routeId);
  const all = plan ? Object.values(plan.checkpoints).flat() : [];
  const alerts = activeAlerts(plan);
  const dash = loading ? '…' : '—';
  const stats = [
    { label: 'Total Routes Analyzed', value: history.length, note: 'trips in history', icon: MapPinned, tone: 'blue' },
    { label: 'Safest Route', value: best ? best.name : dash, note: best ? `${plan.request.origin} → ${plan.request.destination}` : 'Plan a route to see this', icon: ShieldCheck, tone: 'green' },
    { label: 'High-Risk Checkpoints', value: plan ? all.filter((c) => c.risk === 'high').length : dash, note: plan ? `of ${all.length} in the current plan` : 'No active plan', icon: TriangleAlert, tone: 'orange' },
    { label: 'Severe Weather Alerts', value: plan ? all.filter((c) => c.risk === 'severe' || c.risk === 'no_travel').length : dash, note: 'Severe + No Travel checkpoints', icon: CloudLightning, tone: 'red' },
  ];
  return (
    <div className="stack">
      <div className="page-intro"><p>Fleet weather-risk overview for today’s operations.</p><ModeBadge /></div>
      <div className="stat-grid">
        {stats.map(({ label, value, note, icon: Icon, tone }) => (
          <div key={label} className="card stat">
            <span className={`stat-icon ${tone}`}><Icon size={19} /></span>
            <div><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
          </div>
        ))}
      </div>
      <div className="grid-2-1">
        <Card title="Recent Routes" subtitle="Latest analyzed trips" action={<Link className="link" to="/risk">View analytics <ArrowRight size={14} /></Link>}>
          {history.length ? (
            <div className="table-wrap"><table>
              <thead><tr><th>Origin</th><th>Destination</th><th>Distance</th><th>Duration</th><th>Risk status</th><th>Date</th></tr></thead>
              <tbody>{history.slice(0, 7).map((h) => (
                <tr key={h.id}><td>{h.origin}</td><td>{h.destination}</td><td>{Math.round(h.distanceMi)} mi</td><td>{formatDuration(h.durationMin)}</td><td><RiskBadge level={h.risk} /></td><td>{formatDate(h.date)}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <p className="muted pad">Planned routes will appear here.</p>}
        </Card>
        <Card title="Risk Distribution" subtitle="Miles by risk level, all recent routes">
          <RiskDonut miles={sumMiles(history)} />
        </Card>
      </div>
      <div className="grid-2-1">
        <Card title="Weather Alerts" subtitle="Worst conditions on the current plan">
          {alerts.length ? (
            <ul className="alert-list">{alerts.map((a) => (
              <li key={a.id}>
                <div><strong>{a.location}</strong><span>{a.condition}</span></div>
                <RiskBadge level={a.risk} />
                <p>{a.description}</p>
              </li>
            ))}</ul>
          ) : <p className="muted pad">{loading ? 'Checking conditions…' : 'No severe weather on the current plan.'}</p>}
        </Card>
        <Card title="Quick Actions">
          <div className="quick">
            {ACTIONS.map(({ to, icon: Icon, label, hint }) => (
              <Link key={to} to={to}><span className="stat-icon blue"><Icon size={18} /></span><div><strong>{label}</strong><small>{hint}</small></div><ArrowRight size={16} /></Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
