# Routewise: Weather-Aware Truck Routing

Routewise is a React (TypeScript) and Django REST Framework application that helps dispatchers choose the safest route for a truck. It compares up to three route alternatives, evaluates the forecast weather at each checkpoint for the truck's estimated arrival time, applies wind rules based on load weight, and renders a 0-47 hour corridor weather heatmap on a MapLibre GL map.

## Features

- **Route comparison:** up to three alternatives, each scored on forecast risk at the estimated arrival time of every checkpoint.
- **Load-aware wind rules:** wind thresholds adjust to the truck's load weight.
- **Corridor heatmap:** 48 hourly weather frames with a time slider and playback.
- **Localization:** English, Bengali, and Spanish, selectable from the header. The selected language is saved in the browser (`rw-locale`) and applied to the document `lang` attribute.
- **Light and dark themes:** a header toggle that is saved in the browser (`rw-theme`).
- **Mobile layout:** on screens narrower than 980 px, the map fills the viewport.

## Deployment

Set the following variables on the hosting platform. See [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example) for the full list, and [`backend/README.md`](backend/README.md) for the API and Docker details.

| Variable | Purpose |
| --- | --- |
| `DEMO_MODE` | `true` serves simulated data. Set to `false` to use live providers. |
| `MAPBOX_ACCESS_TOKEN` | Optional. When set, Mapbox handles geocoding and routing. When empty, the backend uses Photon and OSRM (OpenStreetMap), which need no key. |
| `VITE_API_URL` | Base URL of the backend API, used by the frontend build. |
| `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS` | Required by the production settings. |
| `REDIS_URL` | Shared cache. Set it whenever more than one process or instance serves the API (the Docker image runs two gunicorn workers; serverless hosts run many instances). Without it, the heatmap request can reach a process that never saw the plan and fail with "assessment not found", and rate limits are counted per process. |

Weather data always comes from Open-Meteo, which needs no key.

## Running Locally

```bash
# 1. Backend (DEMO_MODE=true by default)
cd backend && python -m venv .venv && .venv/Scripts/activate && pip install -r requirements.txt && python manage.py runserver 0.0.0.0:8000

# 2. Frontend (in a second terminal)
cd frontend && npm ci && npm run dev

# 3. Open http://localhost:5173 and select "Try an example trip"
```

The Vite development server proxies `/api` requests to `http://127.0.0.1:8000`. It accepts localhost and IP addresses (for example a phone on the same network); to use another host name, such as a tunnel, set `VITE_DEV_ALLOWED_HOSTS`.

## Architecture

The backend separates pure domain logic from HTTP and provider adapters (`api -> services -> domain`) and uses no database models.

| Endpoint | Description |
| --- | --- |
| `GET /api/health` | Health check. |
| `GET /api/geocode` | Location search. |
| `POST /api/plan` | Fetches up to three routes, samples checkpoints at 10, 25, or 50 mile intervals, computes arrival times, and fetches hourly forecasts for each route concurrently. |
| `GET /api/heatmap` | Returns all 48 hourly frames (0-47 h) in a single payload, so the map animates with `requestAnimationFrame` and `setData()` without further requests. |

The frontend is built with React 18, Vite, TanStack Query, and MapLibre GL. Translations live in `frontend/src/i18n/locales/`.

Further detail is available in [docs/architecture.md](docs/architecture.md).

## Design Decisions and Assumptions

- [docs/risk-rules.md](docs/risk-rules.md): threshold tables, band boundaries (lower bound inclusive, upper bound exclusive), load rules, and worked examples.
- [docs/assumptions.md](docs/assumptions.md): segment ownership, sustained wind versus gusts, handling of missing forecasts, and behavior when fewer than three routes are available.
- [docs/decisions/](docs/decisions/): architecture decision records covering the routing provider, the weather provider, stateless caching, 0.1 degree grid caching, recommendation tie-breaking, and heatmap data transport.

## Testing

```bash
cd backend && pip install -r requirements-dev.txt && pytest && ruff check . && mypy
cd frontend && npm ci && npm run typecheck && npm run lint && npm test && npm run build
```

The backend tests cover domain boundaries, arrival time estimation, recommendations, the HTTP client's retries and time budget, and API behavior with recorded fixtures. They run fully offline and make no network calls. The frontend unit tests use Vitest. CI (`.github/workflows/ci.yml`) also runs Django's deployment checks, builds the Docker image and audits dependencies. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Known Limitations

- The public routing providers (Mapbox, OSRM) do not enforce commercial truck restrictions such as bridge heights, weight limits, or hazmat rules.
- Open-Meteo `wind_speed_10m` is sustained wind at 10 m. Gusts are shown in checkpoint popups as advisory information only.
- Some interface text is not yet translated, including the demo banner, route labels, slider timestamps, units, and recommendation text generated by the backend.
- Free-tier hosts may sleep when idle, which delays the first request.
- The map uses the public OpenStreetMap tile server, and live routing without a Mapbox token uses the public OSRM demo server. Both usage policies discourage heavy or production traffic, so real use needs a keyed tile and routing provider.

## Roadmap

1. Integrate a commercial truck-routing profile (for example HERE or PC\*MILER) to respect height, weight, and grade restrictions.
2. Recommend alternative departure times (for example +2 h or +4 h) using the 16-day Open-Meteo data that is already fetched.
3. Complete translation coverage, including locale-aware units and backend-generated text.
4. Add Playwright end-to-end tests to CI, running against recorded fixtures.
