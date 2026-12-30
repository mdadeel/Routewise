"""Weather provider adapters (Open-Meteo batched + 0.1-deg cache, and demo)."""
from __future__ import annotations

import math
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import urlencode

from django.core.cache import cache

from .http import get_json_with_retry
from .protocols import HourlyForecast, ProviderError

WEATHER_CACHE_TTL_SECONDS = 1800  # 30 minutes
GRID_PRECISION_DECIMALS = 1       # ~0.1 degree grid cell
MAX_BATCH_LOCATIONS = 40


def _grid_key(lat: float, lon: float) -> tuple[float, float]:
    return (round(float(lat), GRID_PRECISION_DECIMALS), round(float(lon), GRID_PRECISION_DECIMALS))


def _cache_key(cell: tuple[float, float]) -> str:
    return f"weather:openmeteo:{cell[0]:.1f}:{cell[1]:.1f}"


def _parse_record(record: dict[str, Any]) -> HourlyForecast | None:
    hourly = record.get("hourly") or {}
    times = hourly.get("time") or []
    if not times:
        return None

    def col(name: str) -> list[float | None]:
        raw = hourly.get(name) or []
        return [
            float(v) if v is not None and math.isfinite(float(v)) and float(v) >= 0 else None
            for v in raw
        ]

    return HourlyForecast(
        times_epoch=[float(t) for t in times],
        wind_mph=col("wind_speed_10m"),
        wind_gusts_mph=col("wind_gusts_10m"),
        rain_in_hr=col("rain"),
        snow_in_hr=col("snowfall"),
    )


class OpenMeteoWeatherProvider:
    name = "Open-Meteo"

    def __init__(self, timeout: float = 10.0) -> None:
        self.timeout = timeout

    def forecasts(self, locations: list[tuple[float, float]]) -> list[HourlyForecast | None]:
        if not locations:
            return []
        cells = [_grid_key(lat, lon) for lat, lon in locations]
        unique_cells = list(dict.fromkeys(cells))

        resolved: dict[tuple[float, float], HourlyForecast | None] = {}
        missing: list[tuple[float, float]] = []
        for cell in unique_cells:
            cached = cache.get(_cache_key(cell))
            if cached is not None:
                resolved[cell] = cached
            else:
                missing.append(cell)

        for start in range(0, len(missing), MAX_BATCH_LOCATIONS):
            batch = missing[start : start + MAX_BATCH_LOCATIONS]
            params = urlencode(
                {
                    "latitude": ",".join(f"{lat:.2f}" for lat, _ in batch),
                    "longitude": ",".join(f"{lon:.2f}" for _, lon in batch),
                    "hourly": "wind_speed_10m,wind_gusts_10m,rain,snowfall",
                    "wind_speed_unit": "mph",
                    "precipitation_unit": "inch",
                    "timeformat": "unixtime",
                    "timezone": "UTC",
                    "forecast_days": 16,
                }
            )
            try:
                payload = get_json_with_retry(
                    f"https://api.open-meteo.com/v1/forecast?{params}",
                    provider=self.name,
                    timeout=self.timeout,
                )
                records = payload if isinstance(payload, list) else [payload]
                if len(records) != len(batch):
                    raise ProviderError(
                        "Weather provider returned unexpected location count.",
                        provider=self.name,
                    )
                for cell, rec in zip(batch, records, strict=False):
                    parsed = _parse_record(rec)
                    resolved[cell] = parsed
                    if parsed is not None:
                        cache.set(_cache_key(cell), parsed, timeout=WEATHER_CACHE_TTL_SECONDS)
            except ProviderError:
                for cell in batch:
                    resolved[cell] = None

        return [resolved.get(cell) for cell in cells]


class DemoWeatherProvider:
    """Deterministic synthetic weather across 72 hours for local preview and testing."""

    name = "Simulated demo weather"

    def forecasts(self, locations: list[tuple[float, float]]) -> list[HourlyForecast | None]:
        base = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
        times = [(base + timedelta(hours=h)).timestamp() for h in range(72)]
        out: list[HourlyForecast | None] = []
        for lat, lon in locations:
            winds: list[float | None] = []
            gusts: list[float | None] = []
            rains: list[float | None] = []
            snows: list[float | None] = []
            phase = abs(lat * 1.7 + lon * 0.9)
            for h in range(72):
                wave = math.sin(phase + h * 0.25)
                wind = max(5.0, 18.0 + 20.0 * wave + (abs(lat - 40.5) * 4.5 if lon > -89.2 else 0))
                rain = max(0.0, 0.35 * math.cos(phase + h * 0.2)) if wave > 0.2 else 0.0
                snow = (
                    max(0.0, 1.1 * math.sin(phase * 0.5 + h * 0.15))
                    if lat > 41.2 and wave < -0.3
                    else 0.0
                )
                winds.append(round(wind, 1))
                gusts.append(round(wind * 1.3, 1))
                rains.append(round(rain, 2))
                snows.append(round(snow, 2))
            out.append(HourlyForecast(times, winds, gusts, rains, snows))
        return out
