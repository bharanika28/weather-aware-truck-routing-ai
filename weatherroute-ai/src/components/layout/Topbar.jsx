import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Calendar, ChevronRight, LifeBuoy, Menu, Search, Settings } from 'lucide-react';
import { NAV } from './nav.js';
import { useRoutes } from '../../context/RouteContext.jsx';
import { RiskBadge } from '../common/ui.jsx';
import { activeAlerts } from '../dashboard/alerts.js';

export default function Topbar({ onMenu }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { plan } = useRoutes();
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState(null); // 'search' | 'alerts' | 'user'
  const ref = useRef(null);
  const page = NAV.find((n) => n.to === pathname) ?? NAV[0];
  const alerts = activeAlerts(plan);

  useEffect(() => {
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setMenu(null); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, []);
  useEffect(() => { setMenu(null); setQuery(''); }, [pathname]);

  const q = query.trim().toLowerCase();
  const results = q ? [
    ...NAV.filter((n) => n.label.toLowerCase().includes(q)).map((n) => ({ to: n.to, label: n.label, hint: 'Page' })),
    ...(plan?.routes ?? []).filter((r) => `${r.name} ${r.label} ${plan.request.origin} ${plan.request.destination}`.toLowerCase().includes(q))
      .map((r) => ({ to: '/compare', label: `${r.name} · ${r.label}`, hint: `${plan.request.origin} to ${plan.request.destination}` })),
  ].slice(0, 7) : [];
  const toggle = (name) => setMenu(menu === name ? null : name);

  return (
    <header className="topbar" ref={ref}>
      <button className="icon-btn menu-btn" onClick={onMenu} aria-label="Open menu"><Menu size={20} /></button>
      <div className="page-title">
        <h1>{page.label}</h1>
        <div className="crumbs"><Link to="/">WeatherRoute AI</Link><ChevronRight size={12} /><span>{page.label}</span></div>
      </div>
      <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); if (results[0]) { navigate(results[0].to); setMenu(null); setQuery(''); } }}>
        <Search size={16} />
        <input aria-label="Search pages and routes" placeholder="Search pages, routes…" value={query}
          onChange={(e) => { setQuery(e.target.value); setMenu('search'); }} onFocus={() => setMenu('search')} />
        {menu === 'search' && q && (
          <div className="dropdown search-results">
            {results.length ? results.map((r, i) => (
              <Link key={i} to={r.to} onClick={() => { setMenu(null); setQuery(''); }}><span>{r.label}</span><small>{r.hint}</small></Link>
            )) : <p className="muted pad">No matches for “{query}”</p>}
          </div>
        )}
      </form>
      <div className="date"><Calendar size={15} />{new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div>
      <div className="pop">
        <button className="icon-btn" onClick={() => toggle('alerts')} aria-label={`Notifications, ${alerts.length} alerts`} aria-expanded={menu === 'alerts'}>
          <Bell size={19} />{alerts.length > 0 && <em>{alerts.length}</em>}
        </button>
        {menu === 'alerts' && (
          <div className="dropdown alerts-menu">
            <h3>Weather alerts</h3>
            {alerts.length ? alerts.map((a) => (
              <Link key={a.id} to="/plan" onClick={() => setMenu(null)}><div><strong>{a.location}</strong><small>{a.condition}</small></div><RiskBadge level={a.risk} /></Link>
            )) : <p className="muted pad">No active alerts.</p>}
          </div>
        )}
      </div>
      <div className="pop">
        <button className="avatar as-btn" onClick={() => toggle('user')} aria-label="User profile" aria-expanded={menu === 'user'}>LM</button>
        {menu === 'user' && (
          <div className="dropdown">
            <h3>Logistics Manager<small>Fleet Operations</small></h3>
            <Link to="/settings" onClick={() => setMenu(null)}><span><Settings size={15} /> Settings</span></Link>
            <Link to="/help" onClick={() => setMenu(null)}><span><LifeBuoy size={15} /> Help & Support</span></Link>
          </div>
        )}
      </div>
    </header>
  );
}
