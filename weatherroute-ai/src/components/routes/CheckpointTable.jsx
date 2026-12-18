import { Fragment, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { RISK_LEVELS, RISK_META } from '../../utils/riskCalculator.js';
import { formatDateTime } from '../../utils/timeCalculator.js';
import { Card, RiskBadge } from '../common/ui.jsx';

const COLUMNS = [
  ['distanceMi', 'Distance (mi)'], ['location', 'Location'], ['lat', 'Latitude'], ['lon', 'Longitude'], ['eta', 'Est. arrival'],
  ['windMph', 'Wind (mph)'], ['rainInHr', 'Rain (in/hr)'], ['snowInHr', 'Snow (in/hr)'], ['condition', 'Condition'], ['risk', 'Risk'],
];

export default function CheckpointTable({ checkpoints, routeName }) {
  const [query, setQuery] = useState('');
  const [risk, setRisk] = useState('all');
  const [sort, setSort] = useState({ key: 'distanceMi', dir: 1 });
  const [openId, setOpenId] = useState(null);
  const q = query.trim().toLowerCase();
  const val = (c) => (sort.key === 'risk' ? RISK_LEVELS.indexOf(c.risk) : c[sort.key]);
  const rows = checkpoints
    .filter((c) => (risk === 'all' || c.risk === risk) && (!q || `${c.location} ${c.condition}`.toLowerCase().includes(q)))
    .sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sort.dir);

  return (
    <Card title={`Checkpoint weather · ${routeName}`} subtitle="Conditions are evaluated at the estimated arrival time at each checkpoint.">
      <div className="filters">
        <label className="input-wrap"><Search size={15} /><input aria-label="Search checkpoints" placeholder="Search location or condition" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <label className="select"><span>Risk level</span>
          <select value={risk} onChange={(e) => setRisk(e.target.value)}>
            <option value="all">All levels</option>
            {RISK_LEVELS.map((l) => <option key={l} value={l}>{RISK_META[l].label}</option>)}
          </select>
        </label>
        <span className="muted count">{rows.length} of {checkpoints.length} checkpoints</span>
      </div>
      <div className="table-wrap tall"><table className="checkpoints">
        <thead><tr>
          <th aria-label="Details" />
          {COLUMNS.map(([key, label]) => (
            <th key={key} aria-sort={sort.key === key ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
              <button onClick={() => setSort({ key, dir: sort.key === key ? -sort.dir : 1 })}>
                {label}{sort.key === key && (sort.dir > 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
              </button>
            </th>
          ))}
        </tr></thead>
        <tbody>
          {rows.map((c) => (
            <Fragment key={c.id}>
              <tr>
                <td><button className="icon-btn xs" aria-label={`Details for ${c.location}`} aria-expanded={openId === c.id} onClick={() => setOpenId(openId === c.id ? null : c.id)}>{openId === c.id ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button></td>
                <td>{c.distanceMi}</td><td>{c.location}</td><td>{c.lat.toFixed(3)}</td><td>{c.lon.toFixed(3)}</td><td>{formatDateTime(c.eta)}</td>
                <td>{c.windMph}</td><td>{c.rainInHr.toFixed(2)}</td><td>{c.snowInHr.toFixed(2)}</td><td>{c.condition}</td><td><RiskBadge level={c.risk} /></td>
              </tr>
              {openId === c.id && (
                <tr className="detail-row"><td colSpan={11}>
                  <b>{c.location}</b>: {c.condition.toLowerCase()} expected on arrival, {formatDateTime(c.eta)}. Wind {c.windMph} mph, rain {c.rainInHr.toFixed(2)} in/hr, snow {c.snowInHr.toFixed(2)} in/hr. {c.loadWarning || 'No truck load escalation at this checkpoint.'}
                </td></tr>
              )}
            </Fragment>
          ))}
          {!rows.length && <tr><td colSpan={11} className="muted empty-row">No checkpoints match these filters.</td></tr>}
        </tbody>
      </table></div>
    </Card>
  );
}
