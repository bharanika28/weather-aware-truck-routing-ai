/** Alerts are derived from the worst checkpoints of the current plan. */
export function activeAlerts(plan, limit = 5) {
  if (!plan) return [];
  const seen = new Set();
  return plan.routes.flatMap((r) => (plan.checkpoints[r.id] ?? []).map((c) => ({ ...c, routeName: r.name })))
    .filter((c) => c.risk === 'severe' || c.risk === 'no_travel')
    .sort((a, b) => (a.risk === b.risk ? b.windMph - a.windMph : a.risk === 'no_travel' ? -1 : 1))
    .filter((c) => !seen.has(c.location) && seen.add(c.location))
    .slice(0, limit)
    .map((c) => ({ ...c, description: c.loadWarning || `${c.routeName}: wind ${c.windMph} mph, rain ${c.rainInHr} in/hr, snow ${c.snowInHr} in/hr at estimated arrival.` }));
}
