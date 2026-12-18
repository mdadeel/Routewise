# Routewise — Weather-Aware Truck Routing

A React (TypeScript) + Django (DRF) application that compares up to three route alternatives by evaluating forecast weather at each checkpoint's estimated arrival time, applying load-weight wind rules, and rendering a 0–47 hour corridor weather heatmap on a MapLibre GL map.

## Live URL

- **Application**: Configure `DEMO_MODE=false`, `MAPBOX_ACCESS_TOKEN`, and `VITE_API_URL` on your host (see `backend/Dockerfile` and `.env.example`).

## Run Locally (3 Commands)

```bash
# 1. Backend (runs in DEMO_MODE=true by default; set MAPBOX_ACCESS_TOKEN & DEMO_MODE=false for live APIs)
cd backend && python -m venv .venv && .venv/Scripts/activate && pip install -r requirements.txt && python manage.py runserver 0.0.0.0:8000

# 2. Frontend (second terminal)
cd frontend && npm install && npm run dev

# 3. Open http://localhost:5173 and click "Try an example trip"
```

## Architecture

The codebase separates pure domain logic from HTTP/provider adapters (`api -> services -> domain`), with zero database models. `POST /api/plan` fetches up to 3 routes, samples 10/25/50-mile checkpoints, computes ETAs, and fetches hourly forecasts concurrently per route. `GET /api/heatmap` returns all 48 hourly frames (`0–47h`) in one payload so MapLibre GL updates via `requestAnimationFrame` + `setData()` without refetching. See [docs/architecture.md](docs/architecture.md).

## Key Decisions & Assumptions

- [docs/risk-rules.md](docs/risk-rules.md) — threshold tables, lower-inclusive/upper-exclusive bands, load rules, and worked examples.
- [docs/assumptions.md](docs/assumptions.md) — segment ownership, sustained wind vs. gusts, missing forecast handling, and fewer-than-3-route behavior.
- [docs/decisions/](docs/decisions/) — short ADRs covering Mapbox, Open-Meteo, stateless caching, 0.1-degree grid caching, tie-break rounding, and 48h heatmap transport.

## Testing

```bash
cd backend && pytest -v && ruff check trips && mypy trips/domain
cd frontend && npm run typecheck && npm run lint && npm run build
```

All 52 backend tests (48 pure domain boundary/ETA/recommendation tests + 4 API/fixture-replay tests) run offline with zero network calls.

## Known Limitations

- Mapbox `driving-traffic` / `driving` does **not** enforce commercial truck restrictions (bridge heights, weight limits, hazmat).
- Open-Meteo `wind_speed_10m` is sustained 10 m wind (gusts are shown in checkpoint popups as advisory context).
- Free-tier hosts may sleep on idle, causing a cold-start delay on the first request.

## What I Would Do Next

1. Integrate a commercial truck-routing profile (e.g. HERE/PC*MILER) for height/weight/grade restrictions.
2. Add departure-time shift recommendations (`+2h`, `+4h`) reusing the already-fetched 16-day Open-Meteo batch.
3. Add Playwright end-to-end tests in CI against recorded fixtures.
