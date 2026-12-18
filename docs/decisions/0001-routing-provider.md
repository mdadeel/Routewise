# ADR 0001: Routing & Geocoding Provider

- **Context**: Need up to 3 route alternatives with geometry, segment timings, and forward geocoding without building a routing engine.
- **Decision**: Use Mapbox Directions v5 (`driving-traffic` with `depart_at` and `alternatives=true`) and Mapbox Geocoding v6 behind `Protocol` interfaces, with a deterministic `DemoRoutingProvider` when `DEMO_MODE=true`.
- **Consequence**: Provides accurate edge-level `distance`/`duration` annotations and up to 3 routes; does not enforce commercial truck restrictions (documented in UI and `assumptions.md`).
