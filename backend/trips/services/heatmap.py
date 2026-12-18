"""Corridor heatmap generation returning all 0-47h frames in one compact payload."""
from __future__ import annotations

import math
from bisect import bisect_left
from datetime import UTC, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from django.core.cache import cache

from trips.domain import WeatherSample, classify_risk_level, sample_polyline
from trips.integrations import HourlyForecast, ProviderError, WeatherProvider

from .providers import get_providers

HEATMAP_CONTEXT_PREFIX = "trip:heatmap:ctx:"
HEATMAP_CONTEXT_TTL = 7200
MAX_CORRIDOR_POINTS = 120
HEATMAP_HOURS = 48


def _corridor_points(
    geometries: list[list[list[float]]],
    distances: list[float],
    half_width_miles: float = 12.0,
) -> list[tuple[float, float]]:
    raw: list[tuple[float, float]] = []
    for geom, dist in zip(geometries, distances, strict=False):
        coords = [(float(p[0]), float(p[1])) for p in geom]
        samples = sample_polyline(coords, 25, provider_distance_miles=max(1.0, float(dist)))
        for idx, (_, (lon, lat)) in enumerate(samples):
            before = samples[max(0, idx - 1)][1]
            after = samples[min(len(samples) - 1, idx + 1)][1]
            cos_lat = max(0.1, math.cos(math.radians(lat)))
            east = (after[0] - before[0]) * cos_lat
            north = after[1] - before[1]
            norm = math.hypot(east, north) or 1.0
            lat_offset = (east / norm) * half_width_miles / 69.0
            lon_offset = (-north / norm) * half_width_miles / (69.0 * cos_lat)
            raw.append((lat, lon))
            raw.append((lat + lat_offset, lon + lon_offset))
            raw.append((lat - lat_offset, lon - lon_offset))

    seen: set[tuple[float, float]] = set()
    unique: list[tuple[float, float]] = []
    for lat, lon in raw:
        key = (round(lat, 2), round(lon, 2))
        if key not in seen:
            seen.add(key)
            unique.append((round(lat, 4), round(lon, 4)))
    if len(unique) <= MAX_CORRIDOR_POINTS:
        return unique
    step = (len(unique) - 1) / (MAX_CORRIDOR_POINTS - 1)
    return [unique[round(i * step)] for i in range(MAX_CORRIDOR_POINTS)]


def save_heatmap_context(
    assessment_id: str,
    *,
    geometries: list[list[list[float]]],
    distances: list[float],
    load_weight_lb: float,
    departure_utc: datetime,
    display_timezone: str,
    mode: str,
) -> None:
    points = _corridor_points(geometries, distances)
    cache.set(
        HEATMAP_CONTEXT_PREFIX + assessment_id,
        {
            "points": points,
            "load_weight_lb": load_weight_lb,
            "departure_epoch": int(departure_utc.timestamp()),
            "display_timezone": display_timezone,
            "mode": mode,
        },
        timeout=HEATMAP_CONTEXT_TTL,
    )


def _nearest_index(times_epoch: list[float], target_epoch: float) -> int | None:
    pos = bisect_left(times_epoch, target_epoch)
    best_idx: int | None = None
    best_diff = 3600.01
    for candidate in (pos - 1, pos):
        if 0 <= candidate < len(times_epoch):
            diff = abs(times_epoch[candidate] - target_epoch)
            if diff <= 3600.0 and diff < best_diff:
                best_diff = diff
                best_idx = candidate
    return best_idx


def _risk_for_hour(
    forecast: HourlyForecast | None, target_epoch: float, load_weight_lb: float
) -> int:
    if forecast is None or not forecast.times_epoch:
        return -1
    idx = _nearest_index(forecast.times_epoch, target_epoch)
    if idx is None:
        return -1
    sample = WeatherSample(
        wind_mph=forecast.wind_mph[idx] if idx < len(forecast.wind_mph) else None,
        rain_in_hr=forecast.rain_in_hr[idx] if idx < len(forecast.rain_in_hr) else None,
        snow_in_hr=forecast.snow_in_hr[idx] if idx < len(forecast.snow_in_hr) else None,
    )
    risk = classify_risk_level(sample, load_weight_lb)
    return int(risk) if risk is not None else -1


def build_heatmap(
    assessment_id: str,
    *,
    weather_provider: WeatherProvider | None = None,
) -> dict[str, Any]:
    """Return all 48 hourly corridor risk frames (hours 0..47) in one payload."""
    ctx = cache.get(HEATMAP_CONTEXT_PREFIX + assessment_id)
    if ctx is None:
        raise ProviderError(
            "Assessment expired or not found. Submit the trip again.",
            provider="application",
            status=404,
            code="ASSESSMENT_NOT_FOUND",
        )

    _, _, default_weather, _ = get_providers()
    weather = weather_provider or default_weather
    points: list[tuple[float, float]] = [tuple(p) for p in ctx["points"]]
    forecasts = weather.forecasts(points)

    departure = datetime.fromtimestamp(ctx["departure_epoch"], tz=UTC)
    tz = ZoneInfo(ctx["display_timezone"])
    hours_meta = []
    for h in range(HEATMAP_HOURS):
        dt = departure + timedelta(hours=h)
        local_dt = dt.astimezone(tz)
        hour_str = local_dt.strftime("%I %p").lstrip("0")
        hours_meta.append(
            {
                "offset": h,
                "timestamp_utc": dt.isoformat().replace("+00:00", "Z"),
                "label": f"{local_dt.strftime('%a')} {hour_str} (+{h}h)",
            }
        )

    cells = []
    for (lat, lon), fc in zip(points, forecasts, strict=False):
        risks = [
            _risk_for_hour(fc, (departure + timedelta(hours=h)).timestamp(), ctx["load_weight_lb"])
            for h in range(HEATMAP_HOURS)
        ]
        cells.append({"lat": lat, "lon": lon, "risks": risks})

    return {
        "assessment_id": assessment_id,
        "mode": ctx["mode"],
        "hour_count": HEATMAP_HOURS,
        "hours": hours_meta,
        "cells": cells,
    }
