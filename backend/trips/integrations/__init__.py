"""External provider adapters and protocols."""

from .geocoding import DemoGeocodingProvider, MapboxGeocodingProvider, PhotonGeocodingProvider
from .protocols import (
    GeocodingProvider,
    HourlyForecast,
    LocationCandidate,
    ProviderError,
    RouteOption,
    RoutingProvider,
    WeatherProvider,
)
from .routing import DemoRoutingProvider, MapboxRoutingProvider, OsrmRoutingProvider
from .weather import DemoWeatherProvider, OpenMeteoWeatherProvider

__all__ = [
    "DemoGeocodingProvider",
    "DemoRoutingProvider",
    "DemoWeatherProvider",
    "GeocodingProvider",
    "HourlyForecast",
    "LocationCandidate",
    "MapboxGeocodingProvider",
    "MapboxRoutingProvider",
    "OpenMeteoWeatherProvider",
    "OsrmRoutingProvider",
    "PhotonGeocodingProvider",
    "ProviderError",
    "RouteOption",
    "RoutingProvider",
    "WeatherProvider",
]
