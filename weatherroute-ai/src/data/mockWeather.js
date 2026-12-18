/**
 * Deterministic synthetic weather field: moving storm cells placed relative to the
 * origin-destination line. The same place at a different hour gives different weather,
 * which is what makes arrival-time evaluation visible in the demo.
 */
const CELLS = [
  // along: 0 = origin, 1 = destination; off: sideways offset as a fraction of trip length
  { along: 0.57, off: 0.0, radius: 0.17, wind: 40, rain: 0.58, snow: 0.0, drift: 0.0022 },
  { along: 0.79, off: 0.06, radius: 0.14, wind: 29, rain: 0.02, snow: 1.75, drift: -0.0015 },
  { along: 0.27, off: 0.12, radius: 0.13, wind: 22, rain: 0.27, snow: 0.0, drift: 0.0018 },
  { along: 0.45, off: -0.27, radius: 0.1, wind: 17, rain: 0.13, snow: 0.0, drift: 0.001 },
];

export function weatherAt(frame, lat, lon, when) {
  const { origin, destination } = frame;
  const k = Math.cos(((origin.lat + destination.lat) / 2) * Math.PI / 180);
  const dx = (destination.lon - origin.lon) * k, dy = destination.lat - origin.lat;
  const len2 = dx * dx + dy * dy || 1;
  const px = (lon - origin.lon) * k, py = lat - origin.lat;
  const along = (px * dx + py * dy) / len2;
  const off = (px * -dy + py * dx) / len2;
  const hours = (new Date(when).getTime() - frame.epoch) / 3600000;
  const cycle = 0.9 + 0.2 * Math.sin((hours / 24) * 2 * Math.PI);

  let wind = 9 + 4 * Math.sin(lat * 1.7 + lon * 0.9 + hours / 5), rain = 0, snow = 0;
  CELLS.forEach((c) => {
    const centre = c.along + c.drift * Math.max(-48, Math.min(96, hours));
    const d2 = ((along - centre) ** 2 + (off - c.off) ** 2) / c.radius ** 2;
    const s = Math.exp(-d2) * cycle;
    wind += c.wind * s; rain += c.rain * s; snow += c.snow * s;
  });
  const round = (v, p) => Math.round(Math.max(0, v) * p) / p;
  const out = { windMph: round(wind, 1), rainInHr: round(rain, 100), snowInHr: round(snow, 100) };
  return { ...out, condition: describe(out) };
}

function describe({ windMph, rainInHr, snowInHr }) {
  if (snowInHr >= 1) return 'Heavy snow';
  if (snowInHr >= 0.2) return 'Snow';
  if (rainInHr >= 0.5) return 'Thunderstorm';
  if (rainInHr >= 0.25) return 'Heavy rain';
  if (rainInHr >= 0.05) return 'Rain';
  if (windMph >= 25) return 'Windy';
  return 'Clear';
}
