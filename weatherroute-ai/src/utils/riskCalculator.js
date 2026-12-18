/**
 * Demo-mode weather risk classification.
 * In API mode the Django backend is authoritative and these results are not used
 * to classify checkpoints.
 *
 * Where the assessment bands share a boundary (e.g. rain "0.10-0.25" and "0.25-0.50"),
 * the boundary value takes the HIGHER risk. "No Travel: above X" is strictly above X.
 */
export const RISK_LEVELS = ['low', 'moderate', 'high', 'severe', 'no_travel'];

export const RISK_META = {
  low: { label: 'Low', color: '#16a34a', soft: '#e8f7ee', text: '#11692f' },
  moderate: { label: 'Moderate', color: '#eab308', soft: '#fdf6d8', text: '#7a5b00' },
  high: { label: 'High', color: '#f97316', soft: '#fff0e3', text: '#9a3f06' },
  severe: { label: 'Severe', color: '#dc2626', soft: '#fde8e8', text: '#9b1c1c' },
  no_travel: { label: 'No Travel', color: '#7f1d1d', soft: '#f1dede', text: '#651414' },
};

export function classifyWind(mph) {
  if (mph >= 55) return 'no_travel';
  if (mph >= 45) return 'severe';
  if (mph >= 35) return 'high';
  if (mph >= 25) return 'moderate';
  return 'low';
}

export function classifyRain(inPerHour) {
  if (inPerHour > 1.0) return 'no_travel';
  if (inPerHour >= 0.5) return 'severe';
  if (inPerHour >= 0.25) return 'high';
  if (inPerHour >= 0.1) return 'moderate';
  return 'low';
}

export function classifySnow(inPerHour) {
  if (inPerHour > 3.0) return 'no_travel';
  if (inPerHour >= 2.0) return 'severe';
  if (inPerHour >= 1.0) return 'high';
  if (inPerHour >= 0.5) return 'moderate';
  return 'low';
}

export const worstRisk = (levels) =>
  levels.reduce((a, b) => (RISK_LEVELS.indexOf(b) > RISK_LEVELS.indexOf(a) ? b : a), 'low');

export function applyLoadRules(windMph, loadLbs) {
  if (windMph >= 55) return { level: 'no_travel', warning: 'Wind 55+ mph: no travel for any truck load.' };
  if (windMph >= 45 && loadLbs > 30000) return { level: 'no_travel', warning: 'Wind 45-54 mph with load over 30,000 lbs: no travel.' };
  if (windMph >= 35 && windMph < 45 && loadLbs > 40000) return { level: 'severe', warning: 'Wind 35-44 mph with load over 40,000 lbs: escalated to Severe.' };
  return { level: 'low', warning: null };
}

export function assessRisk({ windMph = 0, rainInHr = 0, snowInHr = 0 }, loadLbs = 0) {
  const load = applyLoadRules(windMph, loadLbs);
  const factors = { wind: classifyWind(windMph), rain: classifyRain(rainInHr), snow: classifySnow(snowInHr) };
  return { level: worstRisk([...Object.values(factors), load.level]), factors, loadWarning: load.warning };
}

export const RISK_TABLE = [
  { factor: 'Wind', unit: 'mph', bands: ['< 25', '25 - 34', '35 - 44', '45 - 54', '55+'] },
  { factor: 'Rainfall', unit: 'in/hr', bands: ['< 0.10', '0.10 - <0.25', '0.25 - <0.50', '0.50 - 1.00', '> 1.00'] },
  { factor: 'Snowfall', unit: 'in/hr', bands: ['< 0.5', '0.5 - <1.0', '1.0 - <2.0', '2.0 - 3.0', '> 3.0'] },
];

export const LOAD_RULES = [
  { condition: 'Wind 55 mph or higher', load: 'Any load', result: 'no_travel' },
  { condition: 'Wind 45 - 54 mph', load: 'Over 30,000 lbs', result: 'no_travel' },
  { condition: 'Wind 35 - 44 mph', load: 'Over 40,000 lbs', result: 'severe' },
];
