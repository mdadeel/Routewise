"""Geocoding provider adapters (Mapbox v6 and deterministic demo)."""
from __future__ import annotations

from typing import Any
from urllib.parse import urlencode

from django.core.cache import cache

from .http import get_json_with_retry
from .protocols import LocationCandidate, ProviderError


class PhotonGeocodingProvider:
    """Free OpenStreetMap-backed geocoding via Photon (no API key required)."""

    name = "Photon (OSM)"

    def __init__(self, timeout: float = 10.0) -> None:
        self.timeout = timeout

    def geocode(self, query: str, limit: int = 5) -> list[LocationCandidate]:
        cache_key = f"geocode:photon:{query.lower().strip()}:{limit}"
        cached = cache.get(cache_key)
        if cached is not None:
            return cached  # type: ignore[no-any-return]
        params = urlencode({"q": query, "limit": limit})
        data = get_json_with_retry(
            f"https://photon.komoot.io/api/?{params}",
            provider=self.name,
            timeout=self.timeout,
        )
        out = _parse_photon_candidates(data)
        cache.set(cache_key, out, timeout=600)
        return out


def _parse_photon_candidates(data: dict[str, Any]) -> list[LocationCandidate]:
    out: list[LocationCandidate] = []
    for idx, feature in enumerate(data.get("features", [])):
        props = feature.get("properties") or {}
        coords = (feature.get("geometry") or {}).get("coordinates") or []
        if len(coords) != 2:
            continue
        parts = [
            str(props[k])
            for k in ("name", "city", "state", "country")
            if props.get(k)
        ]
        deduped = list(dict.fromkeys(parts))
        label = ", ".join(deduped) if deduped else "Unknown place"
        out.append(
            LocationCandidate(
                id=str(props.get("osm_id") or f"photon_{idx}"),
                label=label,
                context=deduped,
                lat=float(coords[1]),
                lon=float(coords[0]),
            )
        )
    return out


class MapboxGeocodingProvider:
    name = "Mapbox Geocoding"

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

    def geocode(self, query: str, limit: int = 5) -> list[LocationCandidate]:
        params = urlencode(
            {"q": query, "access_token": self.token, "autocomplete": "true", "limit": limit}
        )
        data = get_json_with_retry(
            f"https://api.mapbox.com/search/geocode/v6/forward?{params}",
            provider=self.name,
            timeout=self.timeout,
        )
        out: list[LocationCandidate] = []
        for feature in data.get("features", []):
            props = feature.get("properties") or {}
            coords = (feature.get("geometry") or {}).get("coordinates") or []
            if len(coords) != 2:
                continue
            ctx_map = props.get("context") or {}
            ctx = [
                item["name"]
                for item in ctx_map.values()
                if isinstance(item, dict) and item.get("name")
            ]
            label = (
                props.get("full_address")
                or props.get("name_preferred")
                or props.get("name")
                or "Unknown place"
            )
            out.append(
                LocationCandidate(
                    id=str(props.get("mapbox_id") or feature.get("id", "")),
                    label=str(label),
                    context=ctx,
                    lat=float(coords[1]),
                    lon=float(coords[0]),
                )
            )
        return out


class DemoGeocodingProvider:
    name = "Demo Geocoding"

    PLACES: tuple[tuple[str, float, float], ...] = (
        ("Chicago, Illinois, United States", 41.8781, -87.6298),
        ("St. Louis, Missouri, United States", 38.6270, -90.1994),
        ("Dallas, Texas, United States", 32.7767, -96.7970),
        ("Denver, Colorado, United States", 39.7392, -104.9903),
        ("Indianapolis, Indiana, United States", 39.7684, -86.1581),
        ("Milwaukee, Wisconsin, United States", 43.0389, -87.9065),
        ("New York, New York, United States", 40.7128, -74.0060),
        ("Atlanta, Georgia, United States", 33.7490, -84.3880),
        ("Seattle, Washington, United States", 47.6062, -122.3321),
        ("Los Angeles, California, United States", 34.0522, -118.2437),
    )

    def geocode(self, query: str, limit: int = 5) -> list[LocationCandidate]:
        q = query.lower().strip()
        matches = [
            LocationCandidate(
                id=label,
                label=label,
                context=label.split(", "),
                lat=lat,
                lon=lon,
            )
            for label, lat, lon in self.PLACES
            if q in label.lower()
        ]
        return matches[:limit]
