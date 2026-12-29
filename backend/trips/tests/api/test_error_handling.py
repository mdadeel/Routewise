"""Error-path tests: bad input must map to 4xx, provider failures to typed errors."""
from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from rest_framework.test import APIClient

from trips.integrations import LocationCandidate, ProviderError


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


def _payload(**overrides: object) -> dict[str, object]:
    body: dict[str, object] = {
        "origin": {"label": "Chicago, IL", "lat": 41.8781, "lon": -87.6298},
        "destination": {"label": "St. Louis, MO", "lat": 38.6270, "lon": -90.1994},
        "departure_at": (datetime.now(UTC) + timedelta(hours=2)).isoformat(),
        "display_timezone": "America/Chicago",
        "load_weight_lb": 35000,
        "checkpoint_interval_miles": 25,
    }
    body.update(overrides)
    return body


@pytest.mark.parametrize(
    "bad_zone",
    [
        "/etc/localtime",  # absolute path: ValueError from ZoneInfo
        "../x",  # path traversal: ValueError
        "America/Chicago/",  # trailing slash: ValueError
        "zone.tab",  # tzdata file that is not a zone: ValueError
        "Not/AZone",  # unknown key: ZoneInfoNotFoundError
        "",  # empty string
    ],
)
def test_plan_rejects_malformed_timezone_with_400(
    api_client: APIClient, settings, bad_zone: str
) -> None:
    settings.DEMO_MODE = True
    res = api_client.post("/api/plan", data=_payload(display_timezone=bad_zone), format="json")
    assert res.status_code == 400
    body = res.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert "display_timezone" in body["fields"]


def test_heatmap_unknown_assessment_returns_404(api_client: APIClient, settings) -> None:
    settings.DEMO_MODE = True
    res = api_client.get("/api/heatmap?assessment_id=does-not-exist")
    assert res.status_code == 404
    assert res.json()["code"] == "ASSESSMENT_NOT_FOUND"


def test_heatmap_missing_assessment_id_returns_400(api_client: APIClient) -> None:
    res = api_client.get("/api/heatmap")
    assert res.status_code == 400
    assert res.json()["code"] == "MISSING_ASSESSMENT_ID"


@pytest.mark.parametrize("q", ["a", "x" * 201])
def test_geocode_rejects_bad_query_length(api_client: APIClient, q: str) -> None:
    res = api_client.get("/api/geocode", {"q": q})
    assert res.status_code == 400
    assert res.json()["code"] == "INVALID_QUERY"


def test_geocode_rejects_non_integer_limit(api_client: APIClient, settings) -> None:
    settings.DEMO_MODE = True
    res = api_client.get("/api/geocode", {"q": "Chicago", "limit": "abc"})
    assert res.status_code == 400
    assert res.json()["code"] == "INVALID_LIMIT"


class _RaisingGeocoder:
    name = "Raising geocoder"

    def __init__(self, exc: Exception) -> None:
        self.exc = exc

    def geocode(self, query: str, limit: int = 5) -> list[LocationCandidate]:
        raise self.exc


def _patch_geocoder(monkeypatch: pytest.MonkeyPatch, geocoder: _RaisingGeocoder) -> None:
    from trips.api import views

    monkeypatch.setattr(views, "get_providers", lambda: (geocoder, None, None, "live"))


def test_geocode_provider_error_keeps_status_and_code(
    api_client: APIClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    exc = ProviderError("timed out", provider="x", status=504, code="PROVIDER_TIMEOUT")
    _patch_geocoder(monkeypatch, _RaisingGeocoder(exc))
    res = api_client.get("/api/geocode", {"q": "Chicago"})
    assert res.status_code == 504
    assert res.json()["code"] == "PROVIDER_TIMEOUT"


def test_geocode_provider_value_error_is_internal_not_invalid_limit(
    api_client: APIClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # A parsing bug inside a provider must not be reported as a client error.
    _patch_geocoder(monkeypatch, _RaisingGeocoder(ValueError("bad float")))
    res = api_client.get("/api/geocode", {"q": "Chicago"})
    assert res.status_code == 500
    body = res.json()
    assert body["code"] == "INTERNAL_ERROR"
    assert body["request_id"].startswith("req_")


def test_responses_forbid_framing(api_client: APIClient) -> None:
    res = api_client.get("/api/health")
    assert res.status_code == 200
    assert res["X-Frame-Options"] == "DENY"
