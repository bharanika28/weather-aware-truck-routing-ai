import { LOAD_RULES, RISK_LEVELS, RISK_META, RISK_TABLE } from '../../utils/riskCalculator.js';
import { Card, RiskBadge } from '../common/ui.jsx';

export default function RiskRules() {
  return (
    <Card title="Risk classification rules" subtitle="A checkpoint takes the worst level across wind, rain, snow and load rules. At a shared band boundary, the higher level applies.">
      <div className="table-wrap"><table>
        <thead><tr><th>Factor</th>{RISK_LEVELS.map((l) => <th key={l}><RiskBadge level={l} /></th>)}</tr></thead>
        <tbody>{RISK_TABLE.map((r) => <tr key={r.factor}><td><b>{r.factor}</b> ({r.unit})</td>{r.bands.map((b, i) => <td key={i}>{b}</td>)}</tr>)}</tbody>
      </table></div>
      <h3 className="sub">Truck load-specific rules</h3>
      <ul className="load-rules">
        {LOAD_RULES.map((r) => <li key={r.condition} style={{ borderLeftColor: RISK_META[r.result].color }}><span><b>{r.condition}</b> · {r.load}</span><RiskBadge level={r.result} /></li>)}
      </ul>
    </Card>
  );
}
