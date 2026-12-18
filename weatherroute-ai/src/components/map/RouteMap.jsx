import { useState } from 'react';
import L from 'leaflet';
import { Circle, CircleMarker, Marker, Polyline, Popup, Tooltip } from 'react-leaflet';
import { Layers } from 'lucide-react';
import BaseMap from './BaseMap.jsx';
import { provider, isDemo } from '../../api';
import { useAsync } from '../../hooks/useAsync.js';
import { RISK_LEVELS, RISK_META } from '../../utils/riskCalculator.js';
import { formatDateTime } from '../../utils/timeCalculator.js';
import { RiskBadge } from '../common/ui.jsx';

const pin = (letter, cls) => L.divIcon({ className: '', html: `<span class="map-pin ${cls}">${letter}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] });
const ORIGIN_ICON = pin('O', 'origin');
const DEST_ICON = pin('D', 'dest');
const FACILITY_TYPES = [
  ['fuel', 'Fuel stations', 'F'], ['truck_stop', 'Truck stops', 'T'], ['rest_area', 'Rest areas', 'R'], ['parking', 'Parking facilities', 'P'],
];
const FACILITY_ICONS = Object.fromEntries(FACILITY_TYPES.map(([k, , l]) => [k, pin(l, 'facility')]));
const FACILITY_LABELS = Object.fromEntries(FACILITY_TYPES.map(([key, label]) => [key, label]));

export default function RouteMap({ plan, selectedId, onSelect, loading }) {
  const [panel, setPanel] = useState(() => window.innerWidth > 700);
  const [hidden, setHidden] = useState(new Set());
  const [showRoutes, setShowRoutes] = useState(true);
  const [showCheckpoints, setShowCheckpoints] = useState(true);
  const [weatherLayer, setWeatherLayer] = useState(false);
  const [facilityTypes, setFacilityTypes] = useState(new Set());
  const routes = plan?.routes ?? [];
  const fitKey = routes.map((r) => r.id).join();
  const facilityKey = JSON.stringify(routes.map((r) => r.path));
  const { data: facilities, loading: facilitiesLoading, error: facilitiesError, retry: retryFacilities } =
    useAsync(() => provider.getFacilities(routes), [facilityKey], routes.length > 0);

  const visible = showRoutes ? routes.filter((r) => !hidden.has(r.id)) : [];
  // Draw the selected route last so it sits on top.
  const ordered = [...visible].sort((a, b) => (a.id === selectedId) - (b.id === selectedId));
  const selected = routes.find((r) => r.id === selectedId);
  const checkpoints = selected && !hidden.has(selected.id) ? plan.checkpoints[selected.id] ?? [] : [];
  const main = selected ?? routes[0];
  const toggle = (set, setter, key) => { const n = new Set(set); n.has(key) ? n.delete(key) : n.add(key); setter(n); };
  const visibleFacilities = (facilities ?? []).filter((f) =>
    f && FACILITY_ICONS[f.type] && facilityTypes.has(f.type)
  );
  const uniqueFacilities = visibleFacilities.filter((facility, index, all) => {
    const key = `${facility.id}-${facility.lat}-${facility.lon}`;
    return all.findIndex((item) => `${item.id}-${item.lat}-${item.lon}` === key) === index;
  });

  return (
    <div className="map-card">
      <BaseMap points={routes.flatMap((r) => r.path)} fitKey={fitKey} rightInset={240}>
        {weatherLayer && checkpoints.map((c) => (
          <Circle key={`w-${c.id}`} center={[c.lat, c.lon]} radius={Math.max(plan.request.intervalMi * 1300, 28000)} interactive={false}
            pathOptions={{ stroke: false, fillColor: RISK_META[c.risk]?.color, fillOpacity: 0.2 }} />
        ))}
        {ordered.map((r) => (
          <Polyline key={`${r.id}-${r.id === selectedId}`} positions={r.path} eventHandlers={{ click: () => onSelect(r.id) }}
            pathOptions={{ color: r.color, weight: r.id === selectedId ? 6 : 4, opacity: r.id === selectedId ? 0.95 : 0.5 }}>
            <Tooltip sticky>{r.name} · {r.label}</Tooltip>
          </Polyline>
        ))}
        {showCheckpoints && checkpoints.map((c) => (
          <CircleMarker key={c.id} center={[c.lat, c.lon]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: RISK_META[c.risk]?.color, fillOpacity: 1 }}>
            <Popup>
              <div className="cp-popup">
                <strong>{c.location}</strong>
                <RiskBadge level={c.risk} />
                <dl>
                  <dt>Distance from origin</dt><dd>{c.distanceMi} mi</dd>
                  <dt>Estimated arrival</dt><dd>{formatDateTime(c.eta)}</dd>
                  <dt>Wind speed</dt><dd>{c.windMph} mph</dd>
                  <dt>Rainfall</dt><dd>{c.rainInHr.toFixed(2)} in/hr</dd>
                  <dt>Snowfall</dt><dd>{c.snowInHr.toFixed(2)} in/hr</dd>
                </dl>
                <p><b>Truck load warning:</b> {c.loadWarning || 'None at this checkpoint.'}</p>
                {isDemo && <small>DEMO DATA, not live weather</small>}
              </div>
            </Popup>
          </CircleMarker>
        ))}
        {main?.path.length > 0 && <>
          <Marker position={main.path[0]} icon={ORIGIN_ICON}><Popup><b>Origin</b><br />{plan.request.origin}</Popup></Marker>
          <Marker position={main.path[main.path.length - 1]} icon={DEST_ICON}><Popup><b>Destination</b><br />{plan.request.destination}</Popup></Marker>
        </>}
        {uniqueFacilities.map((f) => (
          <Marker key={`${f.id}-${f.lat}-${f.lon}`} position={[f.lat, f.lon]} icon={FACILITY_ICONS[f.type]}>
            <Popup>
              <div className="facility-popup">
                <strong>{f.name || FACILITY_LABELS[f.type]}</strong>
                <span>{FACILITY_LABELS[f.type]}</span>
                {f.address && <div><b>Address:</b> {f.address}</div>}
                {f.brand && <div><b>Brand:</b> {f.brand}</div>}
                {f.opening_hours && <div><b>Hours:</b> {f.opening_hours}</div>}
              </div>
            </Popup>
          </Marker>
        ))}
      </BaseMap>

      <div className={`map-panel ${panel ? '' : 'collapsed'}`}>
        <button className="map-panel-toggle" onClick={() => setPanel(!panel)} aria-expanded={panel}><Layers size={16} /> Map controls</button>
        {panel && (
          <div className="map-panel-body">
            <h4>Routes</h4>
            <label><input type="checkbox" checked={showRoutes} onChange={(e) => setShowRoutes(e.target.checked)} /> Show routes</label>
            {routes.map((r) => (
              <div key={r.id} className={`route-toggle ${r.id === selectedId ? 'on' : ''}`}>
                <input type="checkbox" aria-label={`Show ${r.name}`} checked={!hidden.has(r.id)} disabled={!showRoutes} onChange={() => toggle(hidden, setHidden, r.id)} />
                <button onClick={() => onSelect(r.id)}><i style={{ background: r.color }} />{r.name} · {r.label}</button>
              </div>
            ))}
            <h4>Layers</h4>
            <label><input type="checkbox" checked={showCheckpoints} onChange={(e) => setShowCheckpoints(e.target.checked)} /> Checkpoints</label>
            <label><input type="checkbox" checked={weatherLayer} onChange={(e) => setWeatherLayer(e.target.checked)} /> Weather risk layer</label>
            <h4>Facilities {isDemo ? '(demo)' : ''}</h4>
            {FACILITY_TYPES.map(([key, label]) => (
              <label key={key}><input type="checkbox" checked={facilityTypes.has(key)} onChange={() => toggle(facilityTypes, setFacilityTypes, key)} /> {label}</label>
            ))}
            {facilitiesLoading && <div className="facility-status" role="status">Loading facilities…</div>}
            {!facilitiesLoading && facilitiesError && (
              <div className="facility-status facility-error" role="alert">
                <span>{facilitiesError}</span>
                <button type="button" onClick={retryFacilities}>Retry</button>
              </div>
            )}
            {!facilitiesLoading && !facilitiesError && facilities && facilities.length === 0 && (
              <div className="facility-status">
                <span>{facilities.warning || 'No facilities found along these routes.'}</span>
                {facilities.warning && (
                  <button type="button" onClick={retryFacilities}>Retry</button>
                )}
              </div>
            )}
            <h4>Legend</h4>
            <ul>{RISK_LEVELS.map((l) => <li key={l}><i style={{ background: RISK_META[l].color }} />{RISK_META[l].label}</li>)}</ul>
          </div>
        )}
      </div>
      {loading && <div className="map-loading" role="status"><div className="radar" /><p>Analyzing weather along three routes…</p></div>}
    </div>
  );
}
