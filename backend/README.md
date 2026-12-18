# Backend domain foundation

This repository starts with provider-independent Python domain logic. Risk calculation, segment summaries, recommendation ranking, geometry sampling, and ETA fallback are pure functions so they can be tested without Django or live provider credentials.

## Run the current domain tests

From the `backend/` directory:

```bash
python -m unittest discover -s tests -v
```

## Current implementation scope

- Explicit FR-18 threshold boundaries and strict FR-19 load comparisons.
- Missing any required weather condition makes overall checkpoint status Unassessed.
- Conservative endpoint-max segment assignment and partial final segment handling.
- Distance-weighted average over assessed segment miles only.
- Complete + zero-No-Travel recommendation eligibility and deterministic lexicographic ranking.
- Polyline-based checkpoint placement and timezone-aware proportional-distance ETA fallback.

Provider integrations and Django HTTP endpoints are the next implementation layer. No live or mock weather is yet presented as an operational assessment.

## Run the Django API (local demo mode)

```bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
DEMO_MODE=true python manage.py runserver 0.0.0.0:8000
```

The API serves `GET /api/v1/health`, `GET /api/v1/geocode?q=...`, `POST /api/v1/assessments`, and `GET /api/v1/assessments/{assessment_id}/heatmap?offset_hours=...`.

Demo mode deliberately returns **simulated route and weather data** and labels every result. It is for exercising the UI only, never for travel decisions. For live routing/geocoding, set `DEMO_MODE=false` and configure `MAPBOX_ACCESS_TOKEN` server-side; weather requests then use Open-Meteo. See the provider spike document for terms, limits, and field semantics.
