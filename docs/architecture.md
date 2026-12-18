# Architecture

Layers depend inward only: `trips/api -> trips/services -> trips/domain`. `trips/domain` has zero Django, HTTP, or I/O imports.

```
React + MapLibre GL (frontend/)
  │
  ├── GET  /api/geocode?q=...        ──► trips/api -> GeocodingProvider (Mapbox v6 / Demo)
  ├── POST /api/plan                 ──► trips/api -> plan_trip()
  │                                        ├── RoutingProvider (Mapbox Directions v5 / Demo)
  │                                        ├── domain/geometry + domain/eta (10/25/50 mi checkpoints)
  │                                        ├── ThreadPoolExecutor (3 routes) -> WeatherProvider (Open-Meteo / Demo)
  │                                        └── domain/risk + domain/recommend
  └── GET  /api/heatmap?assessment_id= ──► trips/api -> build_heatmap()
                                             └── returns all 48 hourly frames (0-47h) in one payload
```

## Request Flow
1. User submits origin, destination, departure timestamp (with offset), load weight, and checkpoint interval.
2. `POST /api/plan` validates via DRF, fetches up to 3 routes, samples checkpoints, computes checkpoint ETAs, and fetches hourly weather concurrently per route (cached in Django cache by 0.1-degree grid cell for 30 minutes).
3. Pure domain functions classify each checkpoint at its ETA hour, aggregate risk miles, and rank eligible routes.
4. Once routes render, the frontend fetches `GET /api/heatmap?assessment_id=...` once and precomputes 48 GeoJSON frames in memory so the 0–47h slider scrubs via `requestAnimationFrame` with zero network requests.
