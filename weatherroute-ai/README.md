# WeatherRoute AI

Weather-aware truck routing and risk assessment frontend. React 18, Vite 6, React Router, Axios, React Leaflet, Recharts, Lucide.

## Setup

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The app starts in **demo mode**, so no backend or API key is needed. Map tiles come from OpenStreetMap and need an internet connection.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build in `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Unit tests for risk rules, route ranking and ETA |

## Pages

| Path | Page |
|---|---|
| `/` | Dashboard: summary cards, recent routes, alerts, risk distribution, quick actions |
| `/plan` | Route form, three routes, interactive map, recommendation, checkpoint table |
| `/compare` | Side-by-side route comparison |
| `/forecast` | 0-48 hour heatmap: risk, wind, rain, snow layers |
| `/risk` | Charts and tables with route and date filters |
| `/settings` | Demo/API switch and planning defaults |
| `/help` | FAQ and risk rules |

## Folder structure

```
src/
  api/          axiosInstance, routeService, weatherService, adapters, index (demo/API switch)
  components/   layout, dashboard, routes, map, weather, analytics, common
  context/      shared route-plan state
  data/         demo provider, mockRoutes, mockWeather, mockCheckpoints
  hooks/        useAsync, settings storage
  pages/        one file per route
  styles/       base, layout, components, map, responsive
  utils/        riskCalculator, routeRanking, timeCalculator, geo
tests/          unit tests (Node's built-in test runner)
```

## How it works

1. A plan request produces three routes.
2. Checkpoints are placed every 10, 25 or 50 miles, plus one at the destination.
3. `ETA = departure + (checkpoint distance / route distance) * route duration`.
4. Weather is sampled **at that ETA** and classified by `utils/riskCalculator.js`.
5. Each checkpoint represents the road halfway to each neighbour; this gives miles per risk level.
6. `utils/routeRanking.js` ranks routes: fewest Severe miles, fewest High miles, lowest average risk, shortest time.

### Assumptions
- The assessment's rain and snow bands share boundaries (e.g. 0.25 is in both Moderate and High). A boundary value takes the **higher** level. "No Travel: above 1.00 / 3.0" is strictly above.
- Average risk is distance-weighted: Low 0, Moderate 1, High 2, Severe 3, No Travel 4.
- The specified ranking does not include No Travel miles as a criterion. The order is implemented as specified, and the UI shows a "Do not dispatch without review" warning if the top route contains any.

### Demo mode limitations
- Locations are limited to the cities offered by the autocomplete.
- Route lines are generated curves between the two cities and do not follow real roads.
- Weather is a deterministic synthetic field. Facility markers are sample points.

## Connecting Django

1. `cp .env.example .env`
2. Set `VITE_DATA_MODE=api` and `VITE_API_BASE_URL=http://localhost:8000`
3. Restart `npm run dev`. (The mode can also be switched on the Settings page; that choice is saved in the browser and overrides `.env`.)
4. Enable CORS in Django for `http://localhost:5173` with `django-cors-headers`.

In API mode, route geometry, checkpoint risk levels, risk miles and the recommendation all come from the backend. If your payloads differ from the contract below, edit `src/api/adapters.js`; the UI does not need to change.

### API contract

List responses may be a plain array or DRF's paginated `{ "results": [...] }`. The frontend does not follow `next` links, so disable pagination or use a large page size for these endpoints.

**`POST /api/routes/plan/`**

```json
{
  "origin": "Chicago, IL",
  "destination": "Denver, CO",
  "departure_time": "2026-12-18T02:30:00.000Z",
  "load_weight_lbs": 35000,
  "checkpoint_interval_miles": 25
}
```

Returns a list of routes:

```json
[{
  "id": "42",
  "name": "Route A",
  "label": "Fastest",
  "path": [[41.8781, -87.6298], [39.7392, -104.9903]],
  "distance_miles": 1003.4,
  "duration_minutes": 1040,
  "estimated_arrival": "2026-12-18T19:50:00Z",
  "risk_miles": { "low": 600, "moderate": 250, "high": 100, "severe": 53.4, "no_travel": 0 },
  "average_risk_score": 0.61,
  "checkpoint_count": 42,
  "warnings": ["Thunderstorm near North Platte, NE"]
}]
```

`path` is `[latitude, longitude]` pairs. If it is omitted, the frontend calls `GET /api/routes/{id}/`.

**`GET /api/routes/{id}/`** returns one route object in the same shape.

**`GET /api/routes/{id}/checkpoints/?interval=25`**

```json
[{
  "id": "42-0",
  "location": "Joliet, IL",
  "distance_miles": 50,
  "latitude": 41.525,
  "longitude": -88.081,
  "eta": "2026-12-18T03:22:00Z",
  "wind_mph": 38,
  "rain_in_hr": 0.12,
  "snow_in_hr": 0,
  "condition": "Rain",
  "risk_level": "high",
  "load_warning": null
}]
```

`risk_level` is one of `low`, `moderate`, `high`, `severe`, `no_travel`.

**`POST /api/routes/compare/`** with `{ "route_ids": ["42","43","44"] }` returns a list of route objects.

**`POST /api/routes/recommend/`** with `{ "route_ids": ["42","43","44"] }` returns:

```json
{ "route_id": "44", "ranking": ["44","43","42"], "reason": "Route C has the fewest severe-risk miles." }
```

**`GET /api/weather/forecast/?route_id=42&hours=48`** returns one item per hour, 0 to 48:

```json
[{
  "hour": 0,
  "time": "2026-12-17T06:00:00Z",
  "points": [{ "latitude": 41.8, "longitude": -87.6, "wind_mph": 18, "rain_in_hr": 0, "snow_in_hr": 0, "condition": "Clear", "risk_level": "low" }]
}]
```

**`GET /api/routes/{id}/heatmap/?hour=6`** returns a list of points in the same shape as `points` above.

Errors: any non-2xx response is shown to the user, using DRF's `detail` field when present.

### Facility layers
Fuel stations, truck stops, rest areas and parking use demo points. For a real POI source, implement `getFacilities(routes)` in `src/api/index.js`, returning `[{ id, type, name, lat, lon }]` with `type` in `fuel | truck_stop | rest_area | parking`.
