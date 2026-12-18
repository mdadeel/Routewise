"""Provider factory reading Django settings."""
from __future__ import annotations

from django.conf import settings

from trips.integrations import (
    DemoGeocodingProvider,
    DemoRoutingProvider,
    DemoWeatherProvider,
    GeocodingProvider,
    MapboxGeocodingProvider,
    MapboxRoutingProvider,
    OpenMeteoWeatherProvider,
    OsrmRoutingProvider,
    PhotonGeocodingProvider,
    RoutingProvider,
    WeatherProvider,
)


def get_providers() -> tuple[GeocodingProvider, RoutingProvider, WeatherProvider, str]:
    """Return (geocoder, router, weather, mode) based on settings."""
    if getattr(settings, "DEMO_MODE", True):
        return (
            DemoGeocodingProvider(),
            DemoRoutingProvider(),
            DemoWeatherProvider(),
            "demo",
        )
    token = getattr(settings, "MAPBOX_ACCESS_TOKEN", "").strip()
    timeout = getattr(settings, "PROVIDER_TIMEOUT_SECONDS", 10.0)
    if token:
        return (
            MapboxGeocodingProvider(token, timeout=timeout),
            MapboxRoutingProvider(token, timeout=timeout),
            OpenMeteoWeatherProvider(timeout=timeout),
            "live",
        )
    # Free zero-key live stack: Photon (OSM) + OSRM (OSM) + Open-Meteo.
    return (
        PhotonGeocodingProvider(timeout=timeout),
        OsrmRoutingProvider(timeout=timeout),
        OpenMeteoWeatherProvider(timeout=timeout),
        "live",
    )
