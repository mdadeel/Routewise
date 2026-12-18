"""API and fixture-replay integration tests (zero network)."""
from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from rest_framework.test import APIClient

from trips.integrations import OsrmRoutingProvider, PhotonGeocodingProvider
from trips.integrations.geocoding import _parse_photon_candidates
from trips.integrations.routing import _parse_mapbox_routes
from trips.integrations.weather import _parse_record
from trips.services.providers import get_providers

FIXTURES = Path(__file__).resolve().parent.parent / "fixtures"


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


def _valid_trip_payload() -> dict:
    dep = (datetime.now(UTC) + timedelta(hours=2)).isoformat()
    return {
        "origin": {"label": "Chicago, IL", "lat": 41.8781, "lon": -87.6298},
        "destination": {"label": "St. Louis, MO", "lat": 38.6270, "lon": -90.1994},
        "departure_at": dep,
        "display_timezone": "America/Chicago",
        "load_weight_lb": 35000,
        "checkpoint_interval_miles": 25,
    }


def test_health_and_geocode_demo(api_client: APIClient, settings) -> None:
    settings.DEMO_MODE = True
    health = api_client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    geo = api_client.get("/api/geocode?q=Chicago")
    assert geo.status_code == 200
    assert len(geo.json()["candidates"]) >= 1


def test_plan_and_48h_heatmap_flow(api_client: APIClient, settings) -> None:
    settings.DEMO_MODE = True
    plan_res = api_client.post("/api/plan", data=_valid_trip_payload(), format="json")
    assert plan_res.status_code == 200
    body = plan_res.json()
    assert len(body["routes"]) == 3
    assert "recommendation" in body
    assert body["recommendation"]["rationale"]

    heat_res = api_client.get(f"/api/heatmap?assessment_id={body['assessment_id']}")
    assert heat_res.status_code == 200
    heat = heat_res.json()
    assert heat["hour_count"] == 48
    assert len(heat["hours"]) == 48
    assert len(heat["hour_summaries"]) == 48
    assert "peak_wind_mph" in heat["hour_summaries"][0]
    assert len(heat["cells"]) > 0
    assert len(heat["cells"][0]["risks"]) == 48


def test_plan_validation_errors(api_client: APIClient) -> None:
    bad = _valid_trip_payload()
    bad["checkpoint_interval_miles"] = 15
    bad["load_weight_lb"] = 95000
    res = api_client.post("/api/plan", data=bad, format="json")
    assert res.status_code == 400
    err = res.json()
    assert err["code"] == "VALIDATION_ERROR"
    assert "checkpoint_interval_miles" in err["fields"]
    assert "load_weight_lb" in err["fields"]


def test_fixture_parsing_for_mapbox_and_open_meteo() -> None:
    mb_raw = json.loads((FIXTURES / "mapbox_directions.json").read_text(encoding="utf-8"))
    routes = _parse_mapbox_routes(mb_raw)
    assert len(routes) == 2
    assert len(routes[0].timing_segments) == 2

    om_raw = json.loads((FIXTURES / "open_meteo_forecast.json").read_text(encoding="utf-8"))
    fc = _parse_record(om_raw)
    assert fc is not None
    assert len(fc.times_epoch) == 6
    assert fc.wind_mph[2] == 46.0

    ph_raw = json.loads((FIXTURES / "photon_geocode.json").read_text(encoding="utf-8"))
    candidates = _parse_photon_candidates(ph_raw)
    assert len(candidates) == 1
    assert candidates[0].label == "Chicago, Illinois, United States"
    assert candidates[0].lat == 41.8781


def test_live_mode_without_mapbox_token_uses_free_osrm_and_photon(settings) -> None:
    settings.DEMO_MODE = False
    settings.MAPBOX_ACCESS_TOKEN = ""
    geocoder, router, _, mode = get_providers()
    assert mode == "live"
    assert isinstance(geocoder, PhotonGeocodingProvider)
    assert isinstance(router, OsrmRoutingProvider)
