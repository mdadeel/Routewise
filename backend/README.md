# Routewise backend

Django REST Framework API for Routewise. It is stateless (no database, see [ADR 0003](../docs/decisions/0003-stateless-no-db.md)) and layered as `api -> services -> domain`, with provider adapters in `integrations`:

| Package | Contents |
| --- | --- |
| `trips/domain` | Pure risk rules, geometry sampling, ETA estimation and route recommendation. No Django imports. |
| `trips/integrations` | Geocoding, routing and weather adapters behind Protocols (Mapbox, Photon, OSRM, Open-Meteo, demo), and the bounded HTTP client. |
| `trips/services` | `plan_trip` and `build_heatmap` orchestration, and provider selection. |
| `trips/api` | Function views, request serializers and rate throttles. |
| `config` | Settings (`base`, `dev`, `prod`), URLs and WSGI. |

## Run locally (demo mode)

Requires Python 3.12. From `backend/`:

```bash
python3.12 -m venv .venv
. .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt   # runtime deps plus pinned dev tools
cp .env.example .env            # optional; DEMO_MODE=true is the default
python manage.py runserver 0.0.0.0:8000
```

`manage.py` uses `config.settings.dev`. `config/wsgi.py` (gunicorn, Vercel) uses `config.settings.prod`, which requires `DJANGO_SECRET_KEY` and `DJANGO_ALLOWED_HOSTS`. All settings are listed in [`.env.example`](.env.example).

Demo mode returns **simulated route and weather data** and labels every result as such. It is for exercising the UI, never for travel decisions. With `DEMO_MODE=false`, geocoding and routing use Mapbox when `MAPBOX_ACCESS_TOKEN` is set, and the free Photon and OSRM (OpenStreetMap) services otherwise. Weather always comes from Open-Meteo.

## Checks

```bash
pytest                 # tests; offline, using recorded fixtures in trips/tests/fixtures
ruff check .           # lint
mypy                   # strict type check; scope is set in pyproject.toml
DJANGO_SECRET_KEY=<any 50+ character value> DJANGO_ALLOWED_HOSTS=example.com \
  python manage.py check --deploy --settings=config.settings.prod
pip-audit -r requirements.txt   # known vulnerabilities in runtime dependencies
```

CI runs the same commands (`.github/workflows/ci.yml`).

Runtime dependencies are listed twice: `pyproject.toml` (used by Vercel) and `requirements.txt` (used by the Dockerfile). Change both together.

## API

All endpoints live under `/api/` (`trips/api/urls.py`) and return JSON. There is no trailing slash.

| Method and path | Purpose | Rate limit |
| --- | --- | --- |
| `GET /api/health` | `{"status": "ok", "mode": "demo" \| "live"}` | 120/min |
| `GET /api/geocode?q=<2-200 chars>&limit=<1-8, default 5>` | Location candidates (`id`, `label`, `context`, `lat`, `lon`). | 60/min |
| `POST /api/plan` | Up to three routes with per-checkpoint ETA, weather and risk, a recommendation, and an `assessment_id`. | 10/min |
| `GET /api/heatmap?assessment_id=<id>` | All 48 hourly corridor risk frames for a previous plan. | 30/min |

`POST /api/plan` body:

```json
{
  "origin": {"label": "Chicago, IL", "lat": 41.8781, "lon": -87.6298},
  "destination": {"label": "St. Louis, MO", "lat": 38.627, "lon": -90.1994},
  "departure_at": "2027-01-15T08:30:00-06:00",
  "display_timezone": "America/Chicago",
  "load_weight_lb": 35000,
  "checkpoint_interval_miles": 25
}
```

`departure_at` needs a UTC offset and must be within the next 14 days. `display_timezone` must be an IANA zone name. `load_weight_lb` is 1 to 80,000, and `checkpoint_interval_miles` is 10, 25 or 50.

The heatmap reads the context that `/api/plan` stored in the Django cache for two hours. When more than one process serves the API, set `REDIS_URL`, or the heatmap request may reach a process that never saw the plan and return 404 `ASSESSMENT_NOT_FOUND`.

### Errors

Errors use one shape: `{"code": "...", "message": "...", "fields": {...}}`, plus `request_id` on 500s.

| Status | Codes |
| --- | --- |
| 400 | `VALIDATION_ERROR` (per-field messages in `fields`), `DOMAIN_ERROR`, `INVALID_QUERY`, `INVALID_LIMIT`, `MISSING_ASSESSMENT_ID` |
| 404 | `ASSESSMENT_NOT_FOUND` (expired or unknown `assessment_id`) |
| 429 | `RATE_LIMITED` (an upstream provider limited us). This API's own throttles answer with DRF's `{"detail": "..."}` body. |
| 502 | `PROVIDER_UNAVAILABLE`, `NO_ROUTES` |
| 503 | `PROVIDER_NOT_CONFIGURED` |
| 504 | `PROVIDER_TIMEOUT` (an upstream call timed out, or the request's time budget ran out) |
| 500 | `INTERNAL_ERROR` with a `request_id` that matches the server log line |

### Upstream time limits

Each upstream call has a socket timeout of `PROVIDER_TIMEOUT_SECONDS` (10 s) and is retried up to twice on 5xx and transport errors. All upstream calls in one `/api/plan` or `/api/heatmap` request also share a budget of `PROVIDER_BUDGET_SECONDS` (20 s), which keeps requests under gunicorn's 30 s timeout. When routing runs out of budget the request returns 504 `PROVIDER_TIMEOUT`. Weather that runs out of budget leaves the affected checkpoints `UNASSESSED`, as other weather failures do.

## Docker

```bash
docker build -t routewise-backend .
docker run --rm -p 8000:8000 \
  -e DJANGO_SECRET_KEY=... -e DJANGO_ALLOWED_HOSTS=localhost -e SECURE_SSL_REDIRECT=false \
  routewise-backend
```

The image runs gunicorn with two workers as a non-root user. `.dockerignore` keeps `.env` files out of the image, so pass settings with `-e` or `--env-file`. With two workers, set `REDIS_URL` (see above).
