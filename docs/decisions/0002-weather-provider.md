# ADR 0002: Weather Provider

- **Context**: Need hourly wind, rain, and snowfall for dozens of route coordinates across a 0–48h+ window.
- **Decision**: Use Open-Meteo Forecast API (`wind_speed_unit=mph`, `precipitation_unit=inch`, multi-coordinate batching up to 40 points/request).
- **Consequence**: Zero API key required, native imperial units (verified `snowfall` converts to `inch`), and `wind_gusts_10m` available in the same call.
