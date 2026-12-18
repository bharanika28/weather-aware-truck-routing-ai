import { Award, OctagonAlert } from 'lucide-react';
import { levelFromScore } from '../../utils/routeRanking.js';
import { formatDuration } from '../../utils/timeCalculator.js';
import { RiskBadge } from '../common/ui.jsx';

export default function RecommendationPanel({ routes, recommendation }) {
  const best = routes.find((r) => r.id === recommendation?.routeId);
  if (!best) return <div className="card pad muted">No recommendation is available for these routes.</div>;
  return (
    <section className="recommend">
      <div className="recommend-head">
        <span className="recommend-icon"><Award size={22} /></span>
        <div><small>Recommended Route</small><h2>{best.name} · {best.label}</h2></div>
      </div>
      <p>{recommendation.reason}</p>
      <dl>
        <div><dt>Severe-risk miles</dt><dd>{Math.round(best.miles.severe)} mi</dd></div>
        <div><dt>High-risk miles</dt><dd>{Math.round(best.miles.high)} mi</dd></div>
        <div><dt>Average risk</dt><dd><RiskBadge level={levelFromScore(best.averageScore)} /></dd></div>
        <div><dt>Travel duration</dt><dd>{formatDuration(best.durationMin)}</dd></div>
      </dl>
      {best.miles.no_travel > 0 && (
        <div className="no-travel-warning" role="alert">
          <OctagonAlert size={20} />
          <span><b>Do not dispatch without review.</b> This route ranks first on the four priority rules, but it contains {Math.round(best.miles.no_travel)} miles classified as No Travel. Consider delaying departure or reducing the load.</span>
        </div>
      )}
    </section>
  );
}
