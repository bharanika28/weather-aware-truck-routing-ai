import { Link } from 'react-router-dom';
import { Card } from '../components/common/ui.jsx';
import RiskRules from '../components/routes/RiskRules.jsx';

const FAQ = [
  ['How do I plan a route?', 'Open Plan a Route, choose an origin and destination, set the departure date, time and load weight, then press Plan Routes. In demo mode, pick locations from the suggestions.'],
  ['How is the recommended route chosen?', 'Routes are ranked by fewest Severe-risk miles, then fewest High-risk miles, then lowest average risk, then shortest travel time. A route is never recommended just for being faster.'],
  ['Which weather is used for a checkpoint?', 'The weather expected at the estimated time the truck reaches that checkpoint. Arrival time is calculated from the distance travelled and the estimated route duration.'],
  ['How are risk miles calculated?', 'Each checkpoint represents the stretch of road halfway back to the previous checkpoint and halfway on to the next. A shorter interval gives a finer estimate.'],
  ['What is average risk?', 'A distance-weighted score where Low = 0, Moderate = 1, High = 2, Severe = 3 and No Travel = 4.'],
  ['Is this live weather?', 'Not in demo mode. Every page shows a DEMO DATA label and all values are generated locally. In API mode the values come from the connected backend.'],
  ['The app says it cannot reach the backend.', 'Check that Django is running at VITE_API_BASE_URL and that django-cors-headers allows this origin. You can switch back to demo mode in Settings.'],
];

export default function Help() {
  return (
    <div className="stack">
      <Card title="Frequently asked questions">
        <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </Card>
      <RiskRules />
      <Card title="Get started">
        <div className="row pad-top"><Link className="btn primary" to="/plan">Plan a route</Link><Link className="btn" to="/settings">Open settings</Link></div>
      </Card>
    </div>
  );
}
