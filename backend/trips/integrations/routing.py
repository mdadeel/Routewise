"""Routing provider adapters (Mapbox Directions v5 and deterministic demo)."""
from __future__ import annotations

import math
from typing import Any
from urllib.parse import urlencode

from django.core.cache import cache

from .http import get_json_with_retry
from .protocols import ProviderError, RouteOption

METERS_PER_MILE = 1609.344


class OsrmRoutingProvider:
    """Free OpenStreetMap routing via OSRM public API (no API key required)."""

    name = "OSRM (OSM)"
    truck_restrictions_supported = False

    def __init__(self, timeout: float = 10.0) -> None:
        self.timeout = timeout

    def routes(
        self,
        origin: dict[str, float],
        destination: dict[str, float],
        departure_at_iso: str | None = None,
    ) -> list[RouteOption]:
        coords = f"{origin['lon']},{origin['lat']};{destination['lon']},{destination['lat']}"
        cache_key = f"route:osrm:{coords}"
        cached = cache.get(cache_key)
        if cached is not None:
            return cached  # type: ignore[no-any-return]
        params = urlencode(
            {
                "alternatives": "3",
                "geometries": "geojson",
                "overview": "full",
                "steps": "true",
            }
        )
        data = get_json_with_retry(
            f"https://router.project-osrm.org/route/v1/driving/{coords}?{params}",
            provider=self.name,
            timeout=self.timeout,
        )
        out = _parse_mapbox_routes(data)
        if out:
            cache.set(cache_key, out, timeout=600)
        return out


class MapboxRoutingProvider:
    name = "Mapbox Directions"
    truck_restrictions_supported = False

    def __init__(self, token: str, timeout: float = 10.0) -> None:
        if not token:
            raise ProviderError(
                "Mapbox token is not configured.",
                provider=self.name,
                status=503,
                code="PROVIDER_NOT_CONFIGURED",
            )
        self.token = token
        self.timeout = timeout

    def routes(
        self,
        origin: dict[str, float],
        destination: dict[str, float],
        departure_at_iso: str | None = None,
    ) -> list[RouteOption]:
        coords = f"{origin['lon']},{origin['lat']};{destination['lon']},{destination['lat']}"
        params_dict: dict[str, str] = {
            "alternatives": "true",
            "geometries": "geojson",
            "overview": "full",
            "annotations": "distance,duration",
            "steps": "true",
            "access_token": self.token,
        }
        profile = "driving"
        if departure_at_iso:
            profile = "driving-traffic"
            params_dict["depart_at"] = departure_at_iso[:16]
        params = urlencode(params_dict)
        data = get_json_with_retry(
            f"https://api.mapbox.com/directions/v5/mapbox/{profile}/{coords}?{params}",
            provider=self.name,
            timeout=self.timeout,
        )
        return _parse_mapbox_routes(data)


def _parse_mapbox_routes(data: dict[str, Any]) -> list[RouteOption]:
    out: list[RouteOption] = []
    for idx, route in enumerate(data.get("routes", [])[:3], start=1):
        raw_geom = (route.get("geometry") or {}).get("coordinates") or []
        if len(raw_geom) < 2:
            continue
        geom = [(float(p[0]), float(p[1])) for p in raw_geom]
        segments = _extract_timing_segments(route)
        out.append(
            RouteOption(
                route_id=f"route_{idx}",
                geometry=geom,
                distance_miles=float(route.get("distance", 0)) / METERS_PER_MILE,
                duration_seconds=float(route.get("duration", 0)),
                timing_segments=segments,
            )
        )
    return out


def _extract_timing_segments(route: dict[str, Any]) -> list[tuple[float, float]]:
    segments: list[tuple[float, float]] = []
    for leg in route.get("legs", []):
        ann = leg.get("annotation") or {}
        dists = ann.get("distance") or []
        durs = ann.get("duration") or []
        if dists and len(dists) == len(durs):
            for d_m, s in zip(dists, durs, strict=False):
                if d_m and s and float(d_m) > 0 and float(s) > 0:
                    segments.append((float(d_m) / METERS_PER_MILE, float(s)))
        else:
            for step in leg.get("steps", []):
                d_m = float(step.get("distance", 0) or 0)
                s = float(step.get("duration", 0) or 0)
                if d_m > 0 and s > 0:
                    segments.append((d_m / METERS_PER_MILE, s))
    return segments


class DemoRoutingProvider:
    name = "Demo Routing"
    truck_restrictions_supported = False

    def routes(
        self,
        origin: dict[str, float],
        destination: dict[str, float],
        departure_at_iso: str | None = None,
    ) -> list[RouteOption]:
        o_lon, o_lat = float(origin["lon"]), float(origin["lat"])
        d_lon, d_lat = float(destination["lon"]), float(destination["lat"])
        dx, dy = d_lon - o_lon, d_lat - o_lat
        length = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / length, dx / length
        base_miles = max(35.0, math.hypot(dx * 54.0, dy * 69.0))
        configs = [
            ("route_1", 0.04, 1.02, 56.0),
            ("route_2", -0.14, 1.10, 54.0),
            ("route_3", 0.20, 1.16, 52.0),
        ]
        result: list[RouteOption] = []
        for route_id, bend, dist_mult, speed_mph in configs:
            pts: list[tuple[float, float]] = []
            for step in range(17):
                t = step / 16.0
                arc = math.sin(t * math.pi) * bend * min(1.8, length * 0.45)
                pts.append((o_lon + dx * t + nx * arc, o_lat + dy * t + ny * arc))
            dist_mi = base_miles * dist_mult
            dur_s = dist_mi / speed_mph * 3600.0
            segs = [(dist_mi / 16.0, dur_s / 16.0)] * 16
            result.append(RouteOption(route_id, pts, dist_mi, dur_s, segs))
        return result
