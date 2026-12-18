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
    RoutingProvider,
    WeatherProvider,
)


def get_providers() -> tuple[GeocodingProvider, RoutingProvider, WeatherProvider, str]:
    """Return (geocoder, router, weather, mode) based on settings.DEMO_MODE."""
    if getattr(settings, "DEMO_MODE", True):
        return (
            DemoGeocodingProvider(),
            DemoRoutingProvider(),
            DemoWeatherProvider(),
            "demo",
        )
    token = getattr(settings, "MAPBOX_ACCESS_TOKEN", "")
    timeout = getattr(settings, "PROVIDER_TIMEOUT_SECONDS", 10.0)
    return (
        MapboxGeocodingProvider(token, timeout=timeout),
        MapboxRoutingProvider(token, timeout=timeout),
        OpenMeteoWeatherProvider(timeout=timeout),
        "live",
    )
