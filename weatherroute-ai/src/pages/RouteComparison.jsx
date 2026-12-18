
import { Award, Check } from 'lucide-react';
import { useRoutes } from '../context/RouteContext.jsx';
import {
  Card,
  EmptyPlan,
  Loading,
  ModeBadge,
  RiskBadge,
} from '../components/common/ui.jsx';
import RiskBar from '../components/common/RiskBar.jsx';
import RecommendationPanel from '../components/routes/RecommendationPanel.jsx';
import { RISK_LEVELS, RISK_META } from '../utils/riskCalculator.js';
import { levelFromScore } from '../utils/routeRanking.js';
import { formatDateTime, formatDuration } from '../utils/timeCalculator.js';

const ROWS = [
  ['Distance', (r) => r.distanceMi, (r) => `${Math.round(r.distanceMi)} mi`, 'min'],
  ['Travel duration', (r) => r.durationMin, (r) => formatDuration(r.durationMin), 'min'],
  ['Estimated arrival', null, (r) => (r.arrival ? formatDateTime(r.arrival) : '—')],
  ['Average risk', (r) => r.averageScore, (r) => <><RiskBadge level={levelFromScore(r.averageScore)} /> {r.averageScore.toFixed(2)}</>, 'min'],
  ...RISK_LEVELS.map((l) => [
    `${RISK_META[l].label} miles`,
    (r) => Math.round(r.miles[l]),
    (r) => `${Math.round(r.miles[l])} mi`,
    l === 'low' ? 'max' : 'min',
  ]),
  ['Checkpoints', null, (r) => r.checkpointCount],
  ['Weather warnings', (r) => r.warnings.length, (r) => r.warnings.length, 'min'],
  ['Risk profile', null, (r) => <RiskBar miles={r.miles} />],
];

export default function RouteComparison() {
  const {
    plan,
    selectedId,
    setSelectedId,
    loading,
  } = useRoutes();

  if (loading) {
    return <div className="card"><Loading label="Comparing routes…" /></div>;
  }

  if (!plan) return <EmptyPlan />;

  const data = plan.routes ?? [];

  if (!data.length) {
    return <div className="card pad muted">The comparison returned no routes.</div>;
  }

  const best = (get, mode) => {
    const values = data.map(get);
    if (new Set(values).size < 2) return null;
    return mode === 'max' ? Math.max(...values) : Math.min(...values);
  };

  return (
    <div className="stack">
      <div className="page-intro">
        <p>
          {plan.request.origin} → {plan.request.destination}
          {' · '}
          {plan.request.loadLbs.toLocaleString('en-US')} lbs
        </p>
        <ModeBadge />
      </div>

      <RecommendationPanel
        routes={data}
        recommendation={plan.recommendation}
      />

      <Card
        title="Side-by-side comparison"
        subtitle="Green cells mark the best value in each row."
      >
        <div className="table-wrap">
          <table className="compare">
            <thead>
              <tr>
                <th>Metric</th>
                {data.map((r) => (
                  <th
                    key={r.id}
                    className={r.id === selectedId ? 'col-selected' : ''}
                  >
                    <span className="route-name">
                      <i style={{ background: r.color }} />
                      {r.name} · {r.label}
                      {r.id === plan.recommendation?.routeId && (
                        <Award size={15} aria-label="Recommended" />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {ROWS.map(([label, get, show, mode]) => {
                const b = get ? best(get, mode) : null;

                return (
                  <tr key={label}>
                    <td>{label}</td>
                    {data.map((r) => (
                      <td
                        key={r.id}
                        className={`${r.id === selectedId ? 'col-selected' : ''} ${
                          b !== null && get(r) === b ? 'best' : ''
                        }`}
                      >
                        {show(r)}
                      </td>
                    ))}
                  </tr>
                );
              })}

              <tr>
                <td>Choose</td>
                {data.map((r) => (
                  <td
                    key={r.id}
                    className={r.id === selectedId ? 'col-selected' : ''}
                  >
                    <button
                      className={`btn sm ${
                        r.id === selectedId ? 'done' : 'primary'
                      }`}
                      onClick={() => setSelectedId(r.id)}
                    >
                      {r.id === selectedId ? (
                        <><Check size={14} /> Selected</>
                      ) : (
                        'Select Route'
                      )}
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="How the ranking works">
        <ol className="priority">
          <li><b>Fewest Severe-risk miles</b></li>
          <li><b>Fewest High-risk miles</b>, if tied on 1</li>
          <li><b>Lowest average risk</b>, if tied on 1 and 2</li>
          <li><b>Shortest travel time</b>, only if everything above is tied</li>
        </ol>
      </Card>
    </div>
  );
}
