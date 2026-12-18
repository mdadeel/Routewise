# ADR 0006: Single-Payload 48-Hour Heatmap Transport

- **Context**: Refetching `/api/heatmap` on every slider drag causes latency, spinners, and dropped frames.
- **Decision**: `GET /api/heatmap?assessment_id=...` returns all 48 hourly frames (`0–47h`) as compact integer risk arrays (`-1..4`) per corridor cell. The frontend precomputes 48 GeoJSON `FeatureCollection`s once and updates MapLibre GL via `requestAnimationFrame` + `setData()`.
- **Consequence**: Zero network requests and zero React parent re-renders while scrubbing or animating the 0–47h slider.
