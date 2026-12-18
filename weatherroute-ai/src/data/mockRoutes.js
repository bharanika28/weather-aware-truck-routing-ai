export const CITIES = [
  ['Chicago, IL', 41.8781, -87.6298], ['Denver, CO', 39.7392, -104.9903], ['Dallas, TX', 32.7767, -96.797],
  ['Atlanta, GA', 33.749, -84.388], ['Los Angeles, CA', 34.0522, -118.2437], ['Phoenix, AZ', 33.4484, -112.074],
  ['Seattle, WA', 47.6062, -122.3321], ['Salt Lake City, UT', 40.7608, -111.891], ['Kansas City, MO', 39.0997, -94.5786],
  ['St. Louis, MO', 38.627, -90.1994], ['Minneapolis, MN', 44.9778, -93.265], ['Omaha, NE', 41.2565, -95.9345],
  ['Nashville, TN', 36.1627, -86.7816], ['Memphis, TN', 35.1495, -90.049], ['Indianapolis, IN', 39.7684, -86.1581],
  ['Columbus, OH', 39.9612, -82.9988], ['New York, NY', 40.7128, -74.006], ['Philadelphia, PA', 39.9526, -75.1652],
  ['Houston, TX', 29.7604, -95.3698], ['Oklahoma City, OK', 35.4676, -97.5164], ['Albuquerque, NM', 35.0844, -106.6504],
  ['Las Vegas, NV', 36.1699, -115.1398], ['San Francisco, CA', 37.7749, -122.4194], ['Portland, OR', 45.5152, -122.6784],
  ['Miami, FL', 25.7617, -80.1918], ['Charlotte, NC', 35.2271, -80.8431], ['Detroit, MI', 42.3314, -83.0458],
].map(([name, lat, lon]) => ({ name, lat, lon }));

// bend = sideways offset of the demo route as a fraction of the straight-line distance
export const ROUTE_TEMPLATES = [
  { key: 'A', name: 'Route A', label: 'Fastest', bend: 0.025, speedMph: 58, color: '#2563eb' },
  { key: 'B', name: 'Route B', label: 'Balanced', bend: 0.15, speedMph: 55, color: '#7c3aed' },
  { key: 'C', name: 'Route C', label: 'Safest', bend: -0.25, speedMph: 54, color: '#0891b2' },
];

const day = (n) => new Date(Date.now() - n * 86400000).toISOString();
const row = (id, origin, destination, distanceMi, durationMin, risk, daysAgo, miles) =>
  ({ id, origin, destination, distanceMi, durationMin, risk, date: day(daysAgo), miles });
const m = (low, moderate, high, severe, no_travel) => ({ low, moderate, high, severe, no_travel });

export const DEMO_HISTORY = [
  row('h1', 'Dallas, TX', 'Atlanta, GA', 782, 862, 'moderate', 1, m(520, 190, 72, 0, 0)),
  row('h2', 'Minneapolis, MN', 'Omaha, NE', 379, 421, 'high', 2, m(96, 118, 121, 44, 0)),
  row('h3', 'Phoenix, AZ', 'Los Angeles, CA', 373, 409, 'low', 4, m(351, 22, 0, 0, 0)),
  row('h4', 'Kansas City, MO', 'Denver, CO', 606, 668, 'severe', 6, m(110, 134, 162, 171, 29)),
  row('h5', 'Nashville, TN', 'Columbus, OH', 381, 425, 'low', 12, m(329, 52, 0, 0, 0)),
  row('h6', 'Salt Lake City, UT', 'Portland, OR', 765, 871, 'no_travel', 19, m(130, 166, 171, 188, 110)),
  row('h7', 'Houston, TX', 'Memphis, TN', 586, 639, 'moderate', 24, m(301, 228, 57, 0, 0)),
  row('h8', 'Indianapolis, IN', 'New York, NY', 712, 791, 'high', 41, m(230, 213, 221, 48, 0)),
];

export const FACILITY_KINDS = [
  { type: 'fuel', label: 'Fuel station', at: 0.18 }, { type: 'truck_stop', label: 'Truck stop', at: 0.38 },
  { type: 'rest_area', label: 'Rest area', at: 0.6 }, { type: 'parking', label: 'Truck parking', at: 0.81 },
];
