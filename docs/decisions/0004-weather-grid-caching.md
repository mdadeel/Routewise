# ADR 0004: Weather Grid Caching

- **Context**: Three alternative routes share overlapping corridors and nearby checkpoints.
- **Decision**: Cache Open-Meteo hourly responses in Django cache keyed by `0.1°` rounded `(lat, lon)` cells with a 30-minute TTL, and fetch the 3 routes concurrently via `ThreadPoolExecutor`.
- **Consequence**: Sharply reduces upstream calls and keeps `/api/plan` latency low under repeat or overlapping queries.
