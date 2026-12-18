import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { dataMode, setDataMode } from '../api';
import axiosInstance from '../api/axiosInstance.js';
import { Card, ModeBadge } from '../components/common/ui.jsx';
import { loadSettings, saveSettings } from '../hooks/useSettings.js';

export default function Settings() {
  const [form, setForm] = useState(() => { const s = loadSettings(); return { intervalMi: s.intervalMi, loadLbs: String(s.loadLbs) }; });
  const [message, setMessage] = useState(null);
  const save = (e) => {
    e.preventDefault();
    const load = Number(form.loadLbs);
    if (!Number.isFinite(load) || load <= 0) return setMessage({ error: 'Default load weight must be a positive number.' });
    setMessage(saveSettings({ intervalMi: Number(form.intervalMi), loadLbs: load }) ? { ok: 'Settings saved.' } : { error: 'This browser blocked saving settings.' });
  };
  return (
    <div className="stack narrow">
      <div className="page-intro"><p>Planning defaults and data source.</p><ModeBadge /></div>
      <Card title="Data source" subtitle="Switching reloads the application.">
        <div className="segmented">
          {[['demo', 'Demo mode'], ['api', 'API mode']].map(([k, label]) => (
            <button key={k} className={k === dataMode ? 'active' : ''} aria-pressed={k === dataMode} onClick={() => k !== dataMode && setDataMode(k)}>{label}</button>
          ))}
        </div>
        <dl className="kv">
          <dt>Backend URL</dt><dd><code>{axiosInstance.defaults.baseURL}</code></dd>
          <dt>Configured by</dt><dd><code>VITE_API_BASE_URL</code> in <code>.env</code></dd>
        </dl>
      </Card>
      <Card title="Planning defaults" subtitle="Used to pre-fill new route plans.">
        <form className="settings-form" onSubmit={save} noValidate>
          <label className="field"><span>Default checkpoint interval</span>
            <div className="input-wrap"><select value={form.intervalMi} onChange={(e) => { setForm({ ...form, intervalMi: e.target.value }); setMessage(null); }}>
              <option value={10}>Every 10 miles</option><option value={25}>Every 25 miles</option><option value={50}>Every 50 miles</option>
            </select></div>
          </label>
          <label className="field"><span>Default truck load weight (lbs)</span>
            <div className="input-wrap"><input type="number" value={form.loadLbs} onChange={(e) => { setForm({ ...form, loadLbs: e.target.value }); setMessage(null); }} /></div>
          </label>
          <div className="row"><button className="btn primary">Save settings</button>
            {message?.ok && <span className="ok" role="status"><CheckCircle2 size={16} /> {message.ok}</span>}
            {message?.error && <span className="field-error" role="alert">{message.error}</span>}
          </div>
        </form>
      </Card>
    </div>
  );
}
