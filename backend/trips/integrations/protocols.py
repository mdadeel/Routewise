"""Provider protocols, normalized DTOs, and typed integration errors."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


class ProviderError(RuntimeError):
    """Typed upstream provider error safe to surface to API clients."""

    def __init__(
        self,
        message: str,
        *,
        provider: str,
        status: int = 502,
        code: str = "PROVIDER_UNAVAILABLE",
    ) -> None:
        super().__init__(message)
        self.provider = provider
        self.status = status
        self.code = code


@dataclass(frozen=True)
class LocationCandidate:
    id: str
    label: str
    context: list[str]
    lat: float
    lon: float


@dataclass(frozen=True)
class RouteOption:
    route_id: str
    geometry: list[tuple[float, float]]  # (lon, lat)
    distance_miles: float
    duration_seconds: float
    timing_segments: list[tuple[float, float]]  # (distance_miles, duration_seconds)


@dataclass(frozen=True)
class HourlyForecast:
    times_epoch: list[float]
    wind_mph: list[float | None]
    wind_gusts_mph: list[float | None]
    rain_in_hr: list[float | None]
    snow_in_hr: list[float | None]


class GeocodingProvider(Protocol):
    name: str

    def geocode(self, query: str, limit: int = 5) -> list[LocationCandidate]: ...


class RoutingProvider(Protocol):
    name: str
    truck_restrictions_supported: bool

    def routes(
        self,
        origin: dict[str, float],
        destination: dict[str, float],
        departure_at_iso: str | None = None,
    ) -> list[RouteOption]: ...


class WeatherProvider(Protocol):
    name: str

    def forecasts(self, locations: list[tuple[float, float]]) -> list[HourlyForecast | None]: ...
