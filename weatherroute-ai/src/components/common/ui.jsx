import { Link } from 'react-router-dom';
import { AlertTriangle, FlaskConical, Loader2, Server, Map as MapIcon } from 'lucide-react';
import { RISK_META } from '../../utils/riskCalculator.js';
import { isDemo } from '../../api';

export function RiskBadge({ level }) {
  const m = RISK_META[level];
  if (!m) return <span className="badge">Unknown</span>;
  return <span className="badge" style={{ background: m.soft, color: m.text }}><i style={{ background: m.color }} />{m.label}</span>;
}

export function ModeBadge() {
  return isDemo
    ? <span className="mode-badge"><FlaskConical size={13} /> DEMO DATA</span>
    : <span className="mode-badge api"><Server size={13} /> API MODE</span>;
}

export function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <header className="card-head">
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Loading({ label = 'Loading…' }) {
  return <div className="state" role="status"><Loader2 className="spin" size={26} /><p>{label}</p></div>;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state error" role="alert">
      <AlertTriangle size={26} /><p>{message}</p>
      {onRetry && <button className="btn" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyPlan() {
  return (
    <div className="state card">
      <MapIcon size={28} /><p>No routes have been planned yet.</p>
      <Link className="btn primary" to="/plan">Plan a route</Link>
    </div>
  );
}
