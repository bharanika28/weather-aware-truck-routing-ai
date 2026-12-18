import { LayoutDashboard, Route, GitCompareArrows, CloudSun, ShieldAlert, Settings, LifeBuoy } from 'lucide-react';

export const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, group: 'Operations' },
  { to: '/plan', label: 'Plan a Route', icon: Route, group: 'Operations' },
  { to: '/compare', label: 'Route Comparison', icon: GitCompareArrows, group: 'Operations' },
  { to: '/forecast', label: 'Weather Forecast', icon: CloudSun, group: 'Intelligence' },
  { to: '/risk', label: 'Risk Analysis', icon: ShieldAlert, group: 'Intelligence' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'System' },
  { to: '/help', label: 'Help & Support', icon: LifeBuoy, group: 'System' },
];
