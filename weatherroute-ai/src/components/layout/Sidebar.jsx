import { NavLink } from 'react-router-dom';
import { Truck, X } from 'lucide-react';
import { NAV } from './nav.js';

export default function Sidebar({ open, onClose }) {
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="logo">
        <span className="logo-mark"><Truck size={20} /></span>
        <span>WeatherRoute <b>AI</b></span>
        <button className="icon-btn close" onClick={onClose} aria-label="Close menu"><X size={18} /></button>
      </div>
      <nav aria-label="Main">
        {['Operations', 'Intelligence', 'System'].map((group) => (
          <div key={group} className="nav-group">
            <small>{group}</small>
            {NAV.filter((n) => n.group === group).map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end={to === '/'} onClick={onClose}><Icon size={18} />{label}</NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-user">
        <span className="avatar">LM</span>
        <div><strong>Logistics Manager</strong><span>Fleet Operations</span></div>
      </div>
    </aside>
  );
}
