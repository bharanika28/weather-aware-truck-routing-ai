import { CITIES } from './mockRoutes.js';
import { weatherAt } from './mockWeather.js';
import { haversineMi, pointAtMi } from '../utils/geo.js';
import { etaAt } from '../utils/timeCalculator.js';
import { assessRisk } from '../utils/riskCalculator.js';

function placeName(lat, lon) {
  let best = CITIES[0], bestD = Infinity;
  CITIES.forEach((c) => {
    const d = haversineMi([lat, lon], [c.lat, c.lon]);
    if (d < bestD) { bestD = d; best = c; }
  });
  return bestD < 15 ? best.name : `${Math.round(bestD)} mi from ${best.name}`;
}

export function buildCheckpoints(route, request, frame) {
  const distances = [];
  for (let d = 0; d < route.distanceMi; d += request.intervalMi) distances.push(d);
  distances.push(route.distanceMi);

  return distances.map((distanceMi, i) => {
    const [lat, lon] = pointAtMi(route.path, distanceMi);
    const eta = etaAt(request.departure, distanceMi, route.distanceMi, route.durationMin);
    const weather = weatherAt(frame, lat, lon, eta); // weather at the ETA, not at departure
    const { level, loadWarning } = assessRisk(weather, request.loadLbs);
    return {
      id: `${route.id}-cp${i}`, location: placeName(lat, lon),
      distanceMi: Math.round(distanceMi * 10) / 10, lat, lon, eta: eta.toISOString(),
      ...weather, risk: level, loadWarning,
    };
  });
}
