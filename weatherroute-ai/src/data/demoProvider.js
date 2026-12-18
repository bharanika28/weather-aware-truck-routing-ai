/** Implements the same interface as the API provider, using local sample data. */
import { CITIES, ROUTE_TEMPLATES, FACILITY_KINDS } from './mockRoutes.js';
import { buildCheckpoints } from './mockCheckpoints.js';
import { weatherAt } from './mockWeather.js';
import { pathLengthMi, pointAtMi } from '../utils/geo.js';
import { summarizeRisk, recommendRoute } from '../utils/routeRanking.js';
import { etaAt } from '../utils/timeCalculator.js';

const cache = new Map(); // route id -> { route, checkpoints, frame }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function findCity(name) {
  const city = CITIES.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
  if (!city) throw new Error(`"${name}" is not in the demo city list. Pick a city from the suggestions, or switch to API mode.`);
  return city;
}

function buildPath(o, d, bend) {
  return Array.from({ length: 61 }, (_, i) => {
    const t = i / 60;
    const s = Math.sin(Math.PI * t) * bend;
    return [o.lat + (d.lat - o.lat) * t + (d.lon - o.lon) * s, o.lon + (d.lon - o.lon) * t - (d.lat - o.lat) * s];
  });
}

function build(request) {
  const origin = findCity(request.origin), destination = findCity(request.destination);
  const dep = new Date(request.departure);
  const frame = { origin, destination, epoch: new Date(dep.getFullYear(), dep.getMonth(), dep.getDate(), 6).getTime() };
  return ROUTE_TEMPLATES.map((t) => {
    const path = buildPath(origin, destination, t.bend);
    const distanceMi = pathLengthMi(path);
    const durationMin = (distanceMi / t.speedMph) * 60;
    const base = {
      id: [t.key, origin.name, destination.name, request.departure, request.loadLbs, request.intervalMi].join('|'),
      name: t.name, label: t.label, color: t.color, path, distanceMi, durationMin,
      arrival: etaAt(dep, distanceMi, distanceMi, durationMin).toISOString(),
    };
    const checkpoints = buildCheckpoints(base, request, frame);
    const warnings = [...new Set(checkpoints.filter((c) => c.risk !== 'low' && c.risk !== 'moderate')
      .map((c) => c.loadWarning || `${c.condition} near ${c.location}`))];
    const route = { ...base, ...summarizeRisk(checkpoints, distanceMi), checkpointCount: checkpoints.length, warnings };
    cache.set(route.id, { route, checkpoints, frame });
    return route;
  });
}

function entry(id) {
  if (!cache.has(id)) {
    const [, origin, destination, departure, loadLbs, intervalMi] = id.split('|');
    build({ origin, destination, departure, loadLbs: Number(loadLbs), intervalMi: Number(intervalMi) });
  }
  return cache.get(id);
}

export const demoProvider = {
  async planRoutes(request) { await wait(900); return build(request); },
  async compareRoutes(ids) { return ids.map((id) => entry(id).route); },
  async getRoute(id) { return entry(id).route; },
  async getCheckpoints(id) { return entry(id).checkpoints; },
  async recommend(routes) { return recommendRoute(routes); },
  async getForecast({ routeId }) {
    const { route, frame } = entry(routeId);
    const now = Date.now();
    const samples = Array.from({ length: 13 }, (_, i) => pointAtMi(route.path, (route.distanceMi * i) / 12));
    return Array.from({ length: 49 }, (_, hour) => ({
      hour, time: new Date(now + hour * 3600000).toISOString(),
      points: samples.map(([lat, lon], i) => ({
        lat, lon, distanceMi: (route.distanceMi * i) / 12,
        ...weatherAt({ ...frame, epoch: now }, lat, lon, now + hour * 3600000),
      })),
    }));
  },
  async getHeatmap(routeId, hour) {
    const { route, frame } = entry(routeId);
    const now = Date.now(), points = [];
    for (let i = 0; i <= 28; i++) {
      const [lat, lon] = pointAtMi(route.path, (route.distanceMi * i) / 28);
      [-0.55, 0, 0.55].forEach((o) => points.push({
        lat: lat + o, lon, ...weatherAt({ ...frame, epoch: now }, lat + o, lon, now + hour * 3600000),
      }));
    }
    return points;
  },
  async getFacilities(routes) {
    return routes.flatMap((r) => FACILITY_KINDS.map((f) => {
      const [lat, lon] = pointAtMi(r.path, r.distanceMi * f.at);
      return { id: `${r.id}-${f.type}`, type: f.type, name: `${f.label} (demo, ${r.name})`, lat, lon };
    }));
  },
};
