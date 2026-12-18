import { useState } from 'react';
import { useRoutes } from '../context/RouteContext.jsx';
import { Card, EmptyPlan, Loading, ModeBadge, RiskBadge } from '../components/common/ui.jsx';
import { RiskDonut, SimpleBars, StackedRiskBars, sumMiles } from '../components/analytics/charts.jsx';
import RiskRules from '../components/routes/RiskRules.jsx';
import { RISK_LEVELS } from '../utils/riskCalculator.js';
import { formatDate, formatDuration } from '../utils/timeCalculator.js';

const RANGES = [{ label: 'Last 7 days', days: 7 }, { label: 'Last 30 days', days: 30 }, { label: 'Last 90 days', days: 90 }, { label: 'All time', days: Infinity }];

export default function RiskAnalysis() {
  const { plan, history, loading } = useRoutes();
  const [routeName, setRouteName] = useState('all');
  const [days, setDays] = useState(30);
  if (loading) return <div className="card"><Loading label="Calculating risk analytics…" /></div>;

  const routes = plan?.routes ?? [];
  const shown = routes.filter((r) => routeName === 'all' || r.name === routeName);
  const checkpoints = shown.flatMap((r) => plan.checkpoints[r.id] ?? []);
  const bars = (get) => shown.map((r) => ({ name: r.name, value: Math.round(get(r) * 10) / 10, color: r.color }));
  const conditions = Object.values(checkpoints.reduce((acc, c) => {
    const row = (acc[c.condition] ??= { name: c.condition, count: 0, wind: 0 });
    row.count++; row.wind = Math.max(row.wind, c.windMph);
    return acc;
  }, {})).sort((a, b) => b.count - a.count);
  const breakdown = shown.map((r) => ({ name: r.name, ...Object.fromEntries(RISK_LEVELS.map((l) => [l, (plan.checkpoints[r.id] ?? []).filter((c) => c.risk === l).length])) }));
  const inRange = history.filter((h) => Date.now() - new Date(h.date) <= days * 86400000);

  return (
    <div className="stack">
      <div className="page-intro"><p>Weather exposure across the current plan and recent trips.</p><ModeBadge /></div>
      {!plan ? <EmptyPlan /> : <>
        <div className="section-head">
          <h2>Current plan · {plan.request.origin} → {plan.request.destination}</h2>
          <label className="select"><span>Route</span>
            <select value={routeName} onChange={(e) => setRouteName(e.target.value)}>
              <option value="all">All routes</option>
              {routes.map((r) => <option key={r.id}>{r.name}</option>)}
            </select>
          </label>
        </div>
        <div className="grid-3">
          <Card title="Overall risk distribution"><RiskDonut miles={sumMiles(shown)} height={190} /></Card>
          <Card title="Severe-risk miles by route"><SimpleBars data={bars((r) => r.miles.severe)} unit="mi" color="#dc2626" /></Card>
          <Card title="High-risk miles by route"><SimpleBars data={bars((r) => r.miles.high)} unit="mi" color="#f97316" /></Card>
          <Card title="Low-risk miles by route"><SimpleBars data={bars((r) => r.miles.low)} unit="mi" color="#16a34a" /></Card>
          <Card title="Travel-time comparison"><SimpleBars data={bars((r) => r.durationMin / 60)} unit="hours" /></Card>
          <Card title="Checkpoint risk breakdown"><StackedRiskBars data={breakdown} height={230} /></Card>
        </div>
        <Card title="Weather condition summary" subtitle="Across the checkpoints of the selected route(s)">
          <div className="table-wrap"><table>
            <thead><tr><th>Condition</th><th>Checkpoints</th><th>Share</th><th>Peak wind</th></tr></thead>
            <tbody>{conditions.map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.count}</td><td>{Math.round((c.count / checkpoints.length) * 100)}%</td><td>{c.wind} mph</td></tr>)}</tbody>
          </table></div>
        </Card>
      </>}
      <div className="section-head">
        <h2>Trip history</h2>
        <label className="select"><span>Date</span>
          <select value={String(days)} onChange={(e) => setDays(Number(e.target.value))}>
            {RANGES.map((r) => <option key={r.label} value={String(r.days)}>{r.label}</option>)}
          </select>
        </label>
      </div>
      <div className="grid-2-1">
        <Card title="Analyzed trips" subtitle={`${inRange.length} trips in this period`}>
          {inRange.length ? <div className="table-wrap"><table>
            <thead><tr><th>Trip</th><th>Distance</th><th>Duration</th><th>Risk</th><th>Date</th></tr></thead>
            <tbody>{inRange.map((h) => <tr key={h.id}><td>{h.origin} → {h.destination}</td><td>{Math.round(h.distanceMi)} mi</td><td>{formatDuration(h.durationMin)}</td><td><RiskBadge level={h.risk} /></td><td>{formatDate(h.date)}</td></tr>)}</tbody>
          </table></div> : <p className="muted pad">No trips in this period.</p>}
        </Card>
        <Card title="Risk distribution in period"><RiskDonut miles={sumMiles(inRange)} height={190} /></Card>
      </div>
      <RiskRules />
    </div>
  );
}
