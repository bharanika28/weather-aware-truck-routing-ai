import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { RISK_LEVELS, RISK_META } from '../../utils/riskCalculator.js';

export function sumMiles(items) {
  return Object.fromEntries(RISK_LEVELS.map((l) => [l, Math.round(items.reduce((s, i) => s + (i.miles?.[l] ?? 0), 0))]));
}

export function RiskDonut({ miles, height = 210 }) {
  const data = RISK_LEVELS.map((l) => ({ key: l, name: RISK_META[l].label, value: miles[l] }));
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return <p className="muted pad">No mileage data for this selection.</p>;
  return (
    <div className="donut">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data.filter((d) => d.value > 0)} dataKey="value" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="none">
            {data.filter((d) => d.value > 0).map((d) => <Cell key={d.key} fill={RISK_META[d.key].color} />)}
          </Pie>
          <Tooltip formatter={(v) => `${v.toLocaleString('en-US')} mi`} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="donut-legend">
        {data.map((d) => (
          <li key={d.key}><i style={{ background: RISK_META[d.key].color }} />{d.name}<b>{Math.round((d.value / total) * 100)}%</b></li>
        ))}
      </ul>
    </div>
  );
}

export function SimpleBars({ data, unit, height = 230, color }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#edf0f5" />
        <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
        <YAxis tickLine={false} axisLine={false} fontSize={12} />
        <Tooltip cursor={{ fill: '#f3f5f9' }} formatter={(v) => [`${v} ${unit}`, '']} separator="" />
        <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={52} fill={color}>
          {data.map((d, i) => <Cell key={i} fill={color || d.color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StackedRiskBars({ data, height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#edf0f5" />
        <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
        <YAxis tickLine={false} axisLine={false} fontSize={12} allowDecimals={false} />
        <Tooltip cursor={{ fill: '#f3f5f9' }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        {RISK_LEVELS.map((l) => <Bar key={l} dataKey={l} name={RISK_META[l].label} stackId="risk" fill={RISK_META[l].color} maxBarSize={52} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}
