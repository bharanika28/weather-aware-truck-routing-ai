import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import RoutePlanner from './pages/RoutePlanner.jsx';
import RouteComparison from './pages/RouteComparison.jsx';
import WeatherForecast from './pages/WeatherForecast.jsx';
import RiskAnalysis from './pages/RiskAnalysis.jsx';
import Settings from './pages/Settings.jsx';
import Help from './pages/Help.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/plan" element={<RoutePlanner />} />
        <Route path="/compare" element={<RouteComparison />} />
        <Route path="/forecast" element={<WeatherForecast />} />
        <Route path="/risk" element={<RiskAnalysis />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/help" element={<Help />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
