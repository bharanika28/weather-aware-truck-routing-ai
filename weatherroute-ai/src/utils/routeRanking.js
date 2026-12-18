import { RISK_LEVELS } from './riskCalculator.js';

/** Aggregate checkpoints into miles per risk level and a distance-weighted average risk (0-4). */
export function summarizeRisk(checkpoints, totalMiles) {
  const miles = Object.fromEntries(RISK_LEVELS.map((l) => [l, 0]));
  checkpoints.forEach((cp, i) => {
    // Each checkpoint represents the road halfway back to the previous and halfway on to the next.
    const prev = i === 0 ? 0 : (checkpoints[i - 1].distanceMi + cp.distanceMi) / 2;
    const next = i === checkpoints.length - 1 ? totalMiles : (checkpoints[i + 1].distanceMi + cp.distanceMi) / 2;
    miles[cp.risk] += next - prev;
  });
  const weighted = RISK_LEVELS.reduce((sum, l, score) => sum + miles[l] * score, 0);
  return { miles, averageScore: totalMiles ? weighted / totalMiles : 0 };
}

export const levelFromScore = (score) => RISK_LEVELS[Math.min(4, Math.round(score))];

// The assessment's priority order. Do not reorder.
const CRITERIA = [
  { label: 'fewer severe-weather miles', value: (r) => Math.round(r.miles.severe * 10) / 10 },
  { label: 'fewer high-risk miles', value: (r) => Math.round(r.miles.high * 10) / 10 },
  { label: 'a lower average risk', value: (r) => Math.round(r.averageScore * 100) / 100 },
  { label: 'a shorter travel time', value: (r) => Math.round(r.durationMin) },
];

export function compareRoutes(a, b) {
  for (const c of CRITERIA) {
    const diff = c.value(a) - c.value(b);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function recommendRoute(routes) {
  if (!routes.length) return null;
  const ranked = [...routes].sort(compareRoutes);
  const [best, ...rest] = ranked;
  let reason = `${best.name} is the only route available.`;
  if (rest.length) {
    const runnerUp = rest[0];
    const idx = CRITERIA.findIndex((c) => c.value(best) !== c.value(runnerUp));
    if (idx === -1) reason = `${best.name} is tied with ${runnerUp.name} on all four criteria.`;
    else {
      const tied = idx ? ` The leading routes are tied on the ${idx === 1 ? 'first criterion' : `first ${idx} criteria`}.` : '';
      reason = `${best.name} is recommended because it has ${CRITERIA[idx].label} than ${runnerUp.name}, the next best option (decided by priority ${idx + 1}).${tied}`;
    }
  }
  return { routeId: best.id, ranking: ranked.map((r) => r.id), reason };
}
