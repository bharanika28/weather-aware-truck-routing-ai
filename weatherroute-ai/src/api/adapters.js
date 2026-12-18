
const STYLES = [
  { name: 'Route A', label: 'Fastest', color: '#2563eb' },
  { name: 'Route B', label: 'Balanced', color: '#7c3aed' },
  { name: 'Route C', label: 'Safest', color: '#0891b2' },
];

const number = (value, fallback = 0) => {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
};

const riskKey = (risk) =>
  String(risk || 'Unknown').toLowerCase().replaceAll(' ', '_');

const riskScore = {
  low: 0,
  moderate: 1,
  high: 2,
  severe: 3,
  no_travel: 4,
};

export function toWeather(weather, checkpoint = {}) {
  const w = weather || {};
  const rain = number(w.precipitation_inches);
  const snow = number(w.snowfall_inches);

  return {
    lat: number(checkpoint.latitude),
    lon: number(checkpoint.longitude),
    windMph: number(w.wind_speed_mph),
    rainInHr: rain,
    snowInHr: snow,
    temperatureC: number(w.temperature_c),
    condition: !weather
      ? 'Unavailable'
      : snow > 0 ? 'Snow'
      : rain > 0 ? 'Rain'
      : 'No precipitation',
    risk: checkpoint.overall_risk || 'Unknown',
    distanceMi: number(checkpoint.distance_from_start_miles),
  };
}

export function toRoute(route, index = 0) {
  const style = STYLES[index % STYLES.length];
  const miles = {
    low: 0,
    moderate: 0,
    high: 0,
    severe: 0,
    no_travel: 0,
  };

  (route.risk_distance_data || []).forEach((item) => {
    const key = riskKey(item.risk);
    if (key in miles) {
      miles[key] = number(item.distance_miles);
    }
  });

  const distanceMi = number(route.distance_miles);
  const weightedScore = Object.entries(miles).reduce(
    (sum, [level, distance]) =>
      sum + distance * (riskScore[level] ?? 0),
    0,
  );

  const checkpoints = route.checkpoints || [];
  const coordinates = route.geometry?.coordinates || [];

  return {
    id: String(route.id),
    name: route.name || style.name,
    label: route.label || style.label,
    color: style.color,
    path: coordinates.map(([longitude, latitude]) => [latitude, longitude]),
    distanceMi,
    durationMin: number(route.duration_hours) * 60,
    arrival: checkpoints.at(-1)?.estimated_arrival || null,
    miles,
    averageScore: distanceMi ? weightedScore / distanceMi : 0,
    checkpointCount: checkpoints.length,
    warnings: checkpoints
      .filter((c) => ['High', 'Severe', 'No Travel'].includes(c.overall_risk))
      .map((c) => `${c.overall_risk} risk at ${number(c.distance_from_start_miles)} miles`),
    severeRiskMiles: number(route.severe_risk_miles),
    highRiskMiles: number(route.high_risk_miles),
    summary: route.summary || '',
  };
}

export function toAnalysis(data) {
  if (data?.status !== 'success' || !Array.isArray(data.ranked_routes)) {
    throw new Error(data?.message || 'Invalid route analysis response.');
  }

  const routes = data.ranked_routes.map(toRoute);

  const checkpoints = Object.fromEntries(
    data.ranked_routes.map((route) => [
      String(route.id),
      (route.checkpoints || []).map((c, i) => ({
        ...toWeather(c.weather, c),
        id: `${route.id}-${i}`,
        location: `Checkpoint ${i + 1}`,
        eta: c.estimated_arrival,
        loadWarning: c.load_warning || null,
        risk: riskKey(c.overall_risk),
        windRisk: c.wind_risk || 'Unknown',
        precipitationRisk: c.precipitation_risk || 'Unknown',
        snowfallRisk: c.snowfall_risk || 'Unknown',
      })),
    ]),
  );

  const recommendedId = data.recommended_route?.id == null
    ? null
    : String(data.recommended_route.id);

  return {
    routes,
    checkpoints,
    recommendation: recommendedId ? {
      routeId: recommendedId,
      ranking: routes.map((r) => r.id),
      reason: data.reason || '',
    } : null,
  };
}
