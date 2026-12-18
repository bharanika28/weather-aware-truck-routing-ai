import { Link } from 'react-router-dom';
import { AlertTriangle, Award, Check, Eye, GitCompareArrows } from 'lucide-react';
import { RISK_LEVELS, RISK_META } from '../../utils/riskCalculator.js';
import { levelFromScore } from '../../utils/routeRanking.js';
import { formatDateTime, formatDuration } from '../../utils/timeCalculator.js';
import { RiskBadge } from '../common/ui.jsx';
import RiskBar from '../common/RiskBar.jsx';

export default function RouteCard({ route, selected, recommended, onSelect, onView }) {
  return (
    <article className={`card route-card ${selected ? 'selected' : ''}`} style={{ '--route': route.color }}>
      <header>
        <div><h3>{route.name}</h3><span>{route.label} Route</span></div>
        {recommended && <span className="rec-tag"><Award size={13} /> Recommended</span>}
      </header>
      <dl className="route-facts">
        <div><dt>Distance</dt><dd>{Math.round(route.distanceMi).toLocaleString('en-US')} mi</dd></div>
        <div><dt>Duration</dt><dd>{formatDuration(route.durationMin)}</dd></div>
        <div><dt>Est. arrival</dt><dd>{route.arrival ? formatDateTime(route.arrival) : '—'}</dd></div>
        <div><dt>Checkpoints</dt><dd>{route.checkpointCount}</dd></div>
      </dl>
      <div className="avg"><span>Average risk ({route.averageScore.toFixed(2)} / 4)</span><RiskBadge level={levelFromScore(route.averageScore)} /></div>
      <RiskBar miles={route.miles} />
      <ul className="mile-list">
        {RISK_LEVELS.map((l) => <li key={l}><i style={{ background: RISK_META[l].color }} />{RISK_META[l].label}<b>{Math.round(route.miles[l])} mi</b></li>)}
      </ul>
      <details className="warnings">
        <summary><AlertTriangle size={14} /> {route.warnings.length} weather warning{route.warnings.length === 1 ? '' : 's'}</summary>
        {route.warnings.length ? <ul>{route.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul> : <p>No High, Severe or No Travel conditions on this route.</p>}
      </details>
      <footer>
        <button className="btn sm" onClick={onView}><Eye size={14} /> View Route</button>
        <button className={`btn sm ${selected ? 'done' : 'primary'}`} onClick={onSelect} aria-pressed={selected}>{selected ? <><Check size={14} /> Selected</> : 'Select Route'}</button>
        <Link className="btn sm wide" to="/compare"><GitCompareArrows size={14} /> Compare Routes</Link>
      </footer>
    </article>
  );
}
