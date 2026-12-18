"""External provider adapters and protocols."""

from .geocoding import DemoGeocodingProvider, MapboxGeocodingProvider
from .protocols import (
    GeocodingProvider,
    HourlyForecast,
    LocationCandidate,
    ProviderError,
    RouteOption,
    RoutingProvider,
    WeatherProvider,
)
from .routing import DemoRoutingProvider, MapboxRoutingProvider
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
    "ProviderError",
    "RouteOption",
    "RoutingProvider",
    "WeatherProvider",
]
