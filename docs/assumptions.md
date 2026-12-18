# Assumptions & Ambiguity Resolutions

1. **Sampling interval & default**: Checkpoints are sampled at `10`, `25` (default), or `50` miles along cumulative haversine polyline distance, always including origin (`0 mi`) and destination.
2. **Segment ownership of miles**: Each checkpoint owns the road segment from the previous checkpoint to itself. Origin owns `0` miles; the destination owns the final partial interval.
3. **Overlapping threshold endpoints**: Treated as lower-inclusive, upper-exclusive `[a, b)` (e.g., `0.25 in/hr` rain is High), while preserving literal No Travel operators (`wind >= 55`, `rain > 1.00`, `snow > 3.0`).
4. **Sustained wind vs. gusts**: Classification uses 10 m sustained `wind_speed_10m` per the brief; `wind_gusts_10m` is fetched and displayed in checkpoint popups as advisory context.
5. **Forecast window & missing data**: Checkpoints use the nearest hourly forecast within `±1 hour` of their ETA. Missing or out-of-window checkpoints are marked `forecast_available: false` (`UNASSESSED`), excluded from `avg_risk`, and disqualify the route from recommendation (never treated as Low).
6. **Heatmap offset reference**: `0–47h` offsets are anchored to the trip's `departure_at` timestamp (rounded to UTC hour on the server) and displayed in the user's selected `display_timezone`.
7. **Routing API & truck restrictions**: Mapbox `driving-traffic` / `driving` is used for route geometry and step/annotation timings. It does **not** enforce commercial truck bridge heights, weight-restricted roads, or hazmat rules; this is disclosed in the UI and README.
8. **Fewer than 3 routes**: If Mapbox returns 1 or 2 routes for a corridor, the app returns what exists and displays a warning rather than fabricating duplicate routes.
