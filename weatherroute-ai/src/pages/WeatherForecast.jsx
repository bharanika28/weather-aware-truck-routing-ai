import { useEffect, useState } from 'react';
import { Area, CartesianGrid, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CloudRain, CloudSnow, Pause, Play, ShieldAlert, Wind } from 'lucide-react';
import { provider, isDemo } from '../api';
import { useAsync } from '../hooks/useAsync.js';
import { useRoutes } from '../context/RouteContext.jsx';
import { Card, EmptyPlan, ErrorState, Loading, ModeBadge, RiskBadge } from '../components/common/ui.jsx';
import BaseMap from '../components/map/BaseMap.jsx';
import HeatmapLayer from '../components/weather/HeatmapLayer.jsx';
import { LAYERS } from '../components/weather/layers.js';
import { RISK_LEVELS, RISK_META, worstRisk } from '../utils/riskCalculator.js';
import { formatDateTime } from '../utils/timeCalculator.js';

const SERIES = { risk: ['windMph', 'Max wind (mph)'], wind: ['windMph', 'Max wind (mph)'], rain: ['rainInHr', 'Max rainfall (in/hr)'], snow: ['snowInHr', 'Max snowfall (in/hr)'] };
const maxOf = (points, key) => points.reduce((m, p) => Math.max(m, p[key]), 0);

export default function WeatherForecast() {
  const { plan, selectedId, setSelectedId, loading: planning } = useRoutes();
  const [hour, setHour] = useState(0);
  const [layer, setLayer] = useState('risk');
  const [playing, setPlaying] = useState(false);
  const route = plan?.routes.find((r) => r.id === selectedId) ?? plan?.routes[0];
  const id = route?.id;
  const forecast = useAsync(() => provider.getForecast({ routeId: id }), [id], !!id);
  const heat = useAsync(() => provider.getHeatmap(id, hour), [id, hour], !!id);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setHour((h) => (h + 1) % 49), 600);
    return () => clearInterval(t);
  }, [playing]);

  if (planning) return <div className="card"><Loading label="Preparing forecast…" /></div>;
  if (!plan || !route) return <EmptyPlan />;
  if (forecast.error || heat.error) return <div className="card"><ErrorState message={forecast.error || heat.error} onRetry={() => { forecast.retry(); heat.retry(); }} /></div>;
  if (!forecast.data) return <div className="card"><Loading label="Loading 48-hour forecast…" /></div>;
  if (!forecast.data.length) return <div className="card pad muted">The backend returned no forecast data for this route.</div>;

  const frame = forecast.data.find((f) => f.hour === hour) ?? forecast.data[Math.min(hour, forecast.data.length - 1)];
  const load = plan.request.loadLbs;
  const levels = frame.points.map((p) => LAYERS.risk.classify(p, load));
  const [key, seriesLabel] = SERIES[layer];
  const chart = forecast.data.map((f) => ({ hour: f.hour, value: maxOf(f.points, key) }));
  const metrics = [
    { icon: Wind, label: 'Max wind', value: `${maxOf(frame.points, 'windMph')} mph` },
    { icon: CloudRain, label: 'Max rainfall', value: `${maxOf(frame.points, 'rainInHr').toFixed(2)} in/hr` },
    { icon: CloudSnow, label: 'Max snowfall', value: `${maxOf(frame.points, 'snowInHr').toFixed(2)} in/hr` },
    { icon: ShieldAlert, label: 'Worst corridor risk', value: <RiskBadge level={worstRisk(levels)} /> },
  ];

  return (
    <div className="stack">
      <div className="page-intro"><p>Corridor conditions for {plan.request.origin} → {plan.request.destination}.{isDemo && ' All values are synthetic sample data.'}</p><ModeBadge /></div>
      <div className="forecast-grid">
        <div className="map-card forecast-map">
          <BaseMap points={route.path} fitKey={id}>
            <HeatmapLayer points={heat.data ?? []} layer={layer} loadLbs={load} path={route.path} color={route.color} />
          </BaseMap>
          <div className={`time-chip ${hour ? '' : 'now'}`}>{hour ? `FORECAST +${hour}h` : 'CURRENT CONDITIONS'}<span>{formatDateTime(frame.time)}</span></div>
          <div className="map-legend"><b>{LAYERS[layer].label}</b>{RISK_LEVELS.map((l) => <span key={l}><i style={{ background: RISK_META[l].color }} />{RISK_META[l].label}</span>)}</div>
        </div>
        <Card title="Forecast controls" className="forecast-controls">
          <label className="select block"><span>Route</span>
            <select value={id} onChange={(e) => setSelectedId(e.target.value)}>
              {plan.routes.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.label}</option>)}
            </select>
          </label>
          <span className="label">Weather layer</span>
          <div className="segmented two">
            {Object.entries(LAYERS).map(([k, l]) => <button key={k} className={k === layer ? 'active' : ''} aria-pressed={k === layer} onClick={() => setLayer(k)}>{l.label}</button>)}
          </div>
          <label className="slider">
            <span>Forecast hour: <b>{hour ? `+${hour}h` : 'Now'}</b></span>
            <input type="range" min="0" max="48" value={hour} onChange={(e) => setHour(Number(e.target.value))} />
            <span className="ticks"><i>0</i><i>12</i><i>24</i><i>36</i><i>48</i></span>
          </label>
          <div className="row">
            <button className="btn" onClick={() => setPlaying(!playing)}>{playing ? <><Pause size={15} /> Pause</> : <><Play size={15} /> Play</>}</button>
            <label className="select grow"><select aria-label="Hourly forecast selection" value={hour} onChange={(e) => setHour(Number(e.target.value))}>
              {forecast.data.map((f) => <option key={f.hour} value={f.hour}>{f.hour ? `+${f.hour}h` : 'Now'} · {formatDateTime(f.time)}</option>)}
            </select></label>
          </div>
          <div className="metrics">
            {metrics.map(({ icon: Icon, label, value }) => <div key={label}><Icon size={17} /><span>{label}</span><b>{value}</b></div>)}
          </div>
        </Card>
      </div>
      <Card title={`${seriesLabel}, next 48 hours`} subtitle="Highest value along the selected route at each hour. The marker follows the slider.">
        <ResponsiveContainer width="100%" height={230}>
          <ComposedChart data={chart} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#edf0f5" />
            <XAxis dataKey="hour" type="number" domain={[0, 48]} ticks={[0, 6, 12, 18, 24, 30, 36, 42, 48]} tickFormatter={(h) => (h ? `+${h}h` : 'Now')} fontSize={12} tickLine={false} axisLine={false} />
            <YAxis fontSize={12} tickLine={false} axisLine={false} />
            <Tooltip labelFormatter={(h) => (h ? `+${h} hours` : 'Now')} formatter={(v) => [v, seriesLabel]} />
            <Area dataKey="value" stroke="#2563eb" fill="#2563eb" fillOpacity={0.1} strokeWidth={2} isAnimationActive={false} />
            <ReferenceLine x={hour} stroke="#0f1f3d" strokeDasharray="4 4" />
          </ComposedChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}
