"""The provider time budget applies to /api/plan routing and to its weather threads."""
from __future__ import annotations

import importlib
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from rest_framework.test import APIClient

from trips.integrations import (
    DemoRoutingProvider,
    DemoWeatherProvider,
    HourlyForecast,
    RouteOption,
)
from trips.integrations import http as http_mod

# trips.services re-exports the plan_trip function, which shadows the submodule name.
plan_trip_mod = importlib.import_module("trips.services.plan_trip")


def _payload() -> dict[str, Any]:
    return {
        "origin": {"label": "Chicago, IL", "lat": 41.8781, "lon": -87.6298},
        "destination": {"label": "St. Louis, MO", "lat": 38.6270, "lon": -90.1994},
        "departure_at": (datetime.now(UTC) + timedelta(hours=2)).isoformat(),
        "display_timezone": "America/Chicago",
        "load_weight_lb": 35000,
        "checkpoint_interval_miles": 25,
    }


class _BudgetCheckingRouter:
    """Router that goes through the real HTTP client (with urlopen stubbed out)."""

    name = "Budget router"
    truck_restrictions_supported = False

    def routes(
        self,
        origin: dict[str, float],
        destination: dict[str, float],
        departure_at_iso: str | None = None,
    ) -> list[RouteOption]:
        http_mod.get_json_with_retry("https://router.test/route", provider=self.name)
        raise AssertionError("unreachable: the budget is already spent")


def test_plan_returns_504_when_budget_is_spent_before_routing(
    monkeypatch: pytest.MonkeyPatch, settings
) -> None:
    def no_network(*args: Any, **kwargs: Any) -> Any:
        raise AssertionError("urlopen must not be called once the budget is spent")

    monkeypatch.setattr(http_mod, "urlopen", no_network)
    settings.PROVIDER_BUDGET_SECONDS = 1e-9
    monkeypatch.setattr(
        plan_trip_mod,
        "get_providers",
        lambda: (None, _BudgetCheckingRouter(), DemoWeatherProvider(), "live"),
    )
    res = APIClient().post("/api/plan", data=_payload(), format="json")
    assert res.status_code == 504
    assert res.json()["code"] == "PROVIDER_TIMEOUT"


class _RecordingWeather:
    name = "Recording weather"

    def __init__(self) -> None:
        self.seen_budgets: list[float | None] = []
        self._demo = DemoWeatherProvider()

    def forecasts(self, locations: list[tuple[float, float]]) -> list[HourlyForecast | None]:
        self.seen_budgets.append(http_mod.remaining_budget())
        return self._demo.forecasts(locations)


def test_weather_threads_share_the_plan_budget(settings) -> None:
    settings.PROVIDER_BUDGET_SECONDS = 20.0
    weather = _RecordingWeather()
    serializer_data = {
        "origin": {"lat": 41.8781, "lon": -87.6298},
        "destination": {"lat": 38.6270, "lon": -90.1994},
        "departure_at": datetime.now(UTC) + timedelta(hours=2),
        "display_timezone": "America/Chicago",
        "load_weight_lb": 35000,
        "checkpoint_interval_miles": 25,
    }
    result = plan_trip_mod.plan_trip(
        serializer_data,
        routing_provider=DemoRoutingProvider(),
        weather_provider=weather,
        mode="demo",
    )
    assert len(result["routes"]) == 3
    assert len(weather.seen_budgets) == 3
    assert all(b is not None and 0 < b <= 20.0 for b in weather.seen_budgets)
    assert http_mod.remaining_budget() is None
