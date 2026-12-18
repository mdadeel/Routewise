"""Pure polyline distance sampling for 10/25/50-mile checkpoints."""
from __future__ import annotations

import math
from collections.abc import Sequence

from .types import DomainValidationError

EARTH_RADIUS_MILES = 3958.7613
ALLOWED_INTERVALS = (10, 25, 50)


def haversine_miles(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Great-circle distance in miles between two (lon, lat) coordinates."""
    lon1, lat1 = map(math.radians, a)
    lon2, lat2 = map(math.radians, b)
    dlat, dlon = lat2 - lat1, lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2.0 * EARTH_RADIUS_MILES * math.asin(min(1.0, math.sqrt(h)))


def _interpolate(
    a: tuple[float, float], b: tuple[float, float], fraction: float
) -> tuple[float, float]:
    return (a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction)


def sample_polyline(
    coordinates: Sequence[tuple[float, float]],
    interval_miles: int = 25,
    *,
    provider_distance_miles: float | None = None,
) -> list[tuple[float, tuple[float, float]]]:
    """Return (distance_miles, (lon, lat)) at origin, interval checkpoints, and destination."""
    if interval_miles not in ALLOWED_INTERVALS:
        raise DomainValidationError("interval_miles must be 10, 25, or 50")
    if len(coordinates) < 2:
        raise DomainValidationError("route geometry must have at least two coordinates")
    if any(not math.isfinite(v) for pt in coordinates for v in pt):
        raise DomainValidationError("route geometry coordinates must be finite")

    cumulative = [0.0]
    for start, end in zip(coordinates, coordinates[1:], strict=False):
        cumulative.append(cumulative[-1] + haversine_miles(start, end))
    geom_len = cumulative[-1]
    if geom_len <= 0:
        raise DomainValidationError("route geometry has zero length")

    total = provider_distance_miles if provider_distance_miles is not None else geom_len
    if not math.isfinite(total) or total <= 0:
        raise DomainValidationError("provider route distance must be positive and finite")

    def locate(target_miles: float) -> tuple[float, float]:
        target_geom = target_miles / total * geom_len
        for idx in range(1, len(cumulative)):
            if target_geom <= cumulative[idx] or idx == len(cumulative) - 1:
                edge = cumulative[idx] - cumulative[idx - 1]
                frac = 0.0 if edge == 0 else (target_geom - cumulative[idx - 1]) / edge
                return _interpolate(
                    coordinates[idx - 1], coordinates[idx], min(1.0, max(0.0, frac))
                )
        return coordinates[-1]

    distances = [0.0]
    marker = float(interval_miles)
    while marker < total - 1e-9:
        distances.append(marker)
        marker += interval_miles
    distances.append(total)
    return [(dist, locate(dist)) for dist in distances]
