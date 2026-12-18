import { useRef, useState } from 'react';
import { useRoutes, defaultRequest } from '../context/RouteContext.jsx';
import { Card, ErrorState, ModeBadge } from '../components/common/ui.jsx';
import RouteForm from '../components/routes/RouteForm.jsx';
import RouteCard from '../components/routes/RouteCard.jsx';
import RecommendationPanel from '../components/routes/RecommendationPanel.jsx';
import CheckpointTable from '../components/routes/CheckpointTable.jsx';
import RiskRules from '../components/routes/RiskRules.jsx';
import RouteMap from '../components/map/RouteMap.jsx';
import { loadSettings } from '../hooks/useSettings.js';

export default function RoutePlanner() {
  const { plan, selectedId, setSelectedId, loading, error, runPlan, clearPlan } = useRoutes();
  const [interval, setIntervalMi] = useState(() => plan?.request.intervalMi ?? loadSettings().intervalMi);
  const last = useRef(plan?.request);
  const mapRef = useRef(null);
  const submit = (values) => { last.current = { ...values, intervalMi: interval }; runPlan(last.current); };
  const changeInterval = (value) => {
    setIntervalMi(value);
    if (plan) { last.current = { ...plan.request, intervalMi: value }; runPlan(last.current, { record: false }); }
  };
  const view = (id) => { setSelectedId(id); mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const initial = plan?.request ?? defaultRequest();
  const selected = plan?.routes.find((r) => r.id === selectedId);

  return (
    <div className="stack">
      <div className="page-intro"><p>Compare three truck routes using the weather expected when the truck reaches each checkpoint.</p><ModeBadge /></div>
      <div className="planner">
        <Card title="Trip details" className="planner-form">
          <RouteForm initial={initial} loading={loading} onSubmit={submit} onClear={clearPlan} />
          <fieldset className="interval">
            <legend>Checkpoint interval</legend>
            <div className="segmented">
              {[10, 25, 50].map((v) => (
                <button key={v} type="button" className={v === interval ? 'active' : ''} aria-pressed={v === interval} disabled={loading} onClick={() => changeInterval(v)}>{v} mi</button>
              ))}
            </div>
          </fieldset>
          {plan && <p className="plan-meta">Showing: <b>{plan.request.origin}</b> → <b>{plan.request.destination}</b>, {plan.request.loadLbs.toLocaleString('en-US')} lbs, every {plan.request.intervalMi} mi.</p>}
        </Card>
        <div ref={mapRef} className="planner-map">
          <RouteMap plan={plan} selectedId={selectedId} onSelect={setSelectedId} loading={loading} />
        </div>
      </div>
      {error && <div className="card"><ErrorState message={error} onRetry={last.current ? () => runPlan(last.current) : null} /></div>}
      {plan && !loading && <>
        <RecommendationPanel routes={plan.routes} recommendation={plan.recommendation} />
        <div className="route-grid">
          {plan.routes.map((r) => (
            <RouteCard key={r.id} route={r} selected={r.id === selectedId} recommended={r.id === plan.recommendation?.routeId}
              onSelect={() => setSelectedId(r.id)} onView={() => view(r.id)} />
          ))}
        </div>
        {selected && ((plan.checkpoints[selected.id] ?? []).length
          ? <CheckpointTable checkpoints={plan.checkpoints[selected.id]} routeName={selected.name} />
          : <div className="card pad muted">The backend returned no checkpoints for {selected.name}.</div>)}
      </>}
      <RiskRules />
    </div>
  );
}
