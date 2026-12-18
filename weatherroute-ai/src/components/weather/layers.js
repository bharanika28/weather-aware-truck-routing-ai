import { assessRisk, classifyRain, classifySnow, classifyWind, RISK_META } from '../../utils/riskCalculator.js';

export const LAYERS = {
  risk: { label: 'Overall risk', classify: (p, load) => p.risk ?? assessRisk(p, load).level, text: (p) => p.condition },
  wind: { label: 'Wind', classify: (p) => classifyWind(p.windMph), text: (p) => `Wind ${p.windMph} mph` },
  rain: { label: 'Rainfall', classify: (p) => classifyRain(p.rainInHr), text: (p) => `Rain ${p.rainInHr.toFixed(2)} in/hr` },
  snow: { label: 'Snowfall', classify: (p) => classifySnow(p.snowInHr), text: (p) => `Snow ${p.snowInHr.toFixed(2)} in/hr` },
};

export function colorFor(layer, p, loadLbs) {
  const level = layer.classify(p, loadLbs);
  return { fill: RISK_META[level]?.color ?? '#94a3b8', opacity: level === 'low' ? 0.16 : 0.34, text: `${layer.text(p)} · ${RISK_META[level]?.label ?? 'Unknown'}` };
}
