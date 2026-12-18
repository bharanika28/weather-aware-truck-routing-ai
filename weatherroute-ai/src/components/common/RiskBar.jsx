import { RISK_LEVELS, RISK_META } from '../../utils/riskCalculator.js';

export default function RiskBar({ miles }) {
  const total = RISK_LEVELS.reduce((s, l) => s + miles[l], 0) || 1;
  return (
    <div className="risk-bar" role="img" aria-label={RISK_LEVELS.map((l) => `${RISK_META[l].label}: ${Math.round(miles[l])} miles`).join(', ')}>
      {RISK_LEVELS.map((l) => miles[l] > 0 && <span key={l} style={{ width: `${(miles[l] / total) * 100}%`, background: RISK_META[l].color }} />)}
    </div>
  );
}
