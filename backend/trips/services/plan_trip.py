"""Trip planning orchestration: routing, concurrent weather fetch, risk & recommendation."""
from __future__ import annotations

import contextvars
import secrets
from bisect import bisect_left
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from django.conf import settings
from django.core.cache import cache

from trips.domain import (
    CheckpointPoint,
    RouteMetrics,
    WeatherSample,
    assess_checkpoint,
    estimate_checkpoint_etas,
    estimate_etas_from_segments,
    recommend_routes,
    sample_polyline,
    summarize_route,
)
from trips.integrations import (
    HourlyForecast,
    ProviderError,
    RouteOption,
    RoutingProvider,
    WeatherProvider,
)
from trips.integrations.http import provider_deadline

from .heatmap import save_heatmap_context
from .providers import get_providers


def _nearest_sample(
    forecast: HourlyForecast | None, target: datetime
) -> tuple[WeatherSample, datetime | None, str | None]:
    if forecast is None or not forecast.times_epoch:
        return WeatherSample(None, None, None), None, "Weather forecast unavailable."
    target_ts = target.astimezone(UTC).timestamp()
    times = forecast.times_epoch
    pos = bisect_left(times, target_ts)
    idx: int | None = None
    best_diff = 3600.01
    for candidate in (pos - 1, pos):
        if 0 <= candidate < len(times):
            diff = abs(times[candidate] - target_ts)
            if diff <= 3600.0 and diff < best_diff:
                best_diff = diff
                idx = candidate
    if idx is None:
        return WeatherSample(None, None, None), None, "ETA outside forecast window."
    valid_ts = times[idx]

    def at(series: list[float | None]) -> float | None:
        return series[idx] if idx < len(series) else None

    return (
        WeatherSample(
            wind_mph=at(forecast.wind_mph),
            rain_in_hr=at(forecast.rain_in_hr),
            snow_in_hr=at(forecast.snow_in_hr),
            wind_gusts_mph=at(forecast.wind_gusts_mph),
        ),
        datetime.fromtimestamp(valid_ts, tz=UTC),
        None,
    )


def _prepare_route(
    route: RouteOption, departure: datetime, interval_miles: int
) -> dict[str, Any]:
    sampled = sample_polyline(
        route.geometry, interval_miles, provider_distance_miles=route.distance_miles
    )
    distances = [d for d, _ in sampled]
    try:
        etas = estimate_etas_from_segments(
            departure,
            route.duration_seconds,
            distances,
            route.distance_miles,
            route.timing_segments,
        )
        eta_method = "provider_segments"
    except ValueError:
        etas = estimate_checkpoint_etas(
            departure, route.duration_seconds, distances, route.distance_miles
        )
        eta_method = "proportional_distance"
    return {
        "route": route,
        "sampled": sampled,
        "etas": etas,
        "eta_method": eta_method,
    }


def _serialize_checkpoint(
    route_id: str,
    seq: int,
    dist: float,
    coord: tuple[float, float],
    eta: datetime,
    tz_name: str,
    eta_method: str,
    forecast: HourlyForecast | None,
    load_weight_lb: float,
) -> tuple[dict[str, Any], CheckpointPoint]:
    sample, valid_at, err = _nearest_sample(forecast, eta)
    missing_reasons = {k: err for k in ("wind", "rain", "snow")} if err else None
    assessed = assess_checkpoint(sample, load_weight_lb, missing_reasons=missing_reasons)
    cp_id = f"{route_id}_cp_{seq}"
    local_eta = (
        (eta + timedelta(seconds=30))
        .replace(second=0, microsecond=0)
        .astimezone(ZoneInfo(tz_name))
        .strftime("%Y-%m-%d %H:%M %Z")
    )

    payload = {
        "checkpoint_id": cp_id,
        "sequence": seq,
        "distance_miles": round(dist, 2),
        "lat": coord[1],
        "lon": coord[0],
        "eta_utc": eta.astimezone(UTC).isoformat().replace("+00:00", "Z"),
        "eta_local": local_eta,
        "eta_method": eta_method,
        "forecast_available": assessed.forecast_available,
        "forecast_valid_utc": (
            valid_at.isoformat().replace("+00:00", "Z") if valid_at else None
        ),
        "risk": assessed.risk.name if assessed.risk is not None else "UNASSESSED",
        "risk_level": int(assessed.risk) if assessed.risk is not None else -1,
        "reason": assessed.reason,
        "weather": {
            "wind_mph": sample.wind_mph,
            "wind_gusts_mph": sample.wind_gusts_mph,
            "rain_in_hr": sample.rain_in_hr,
            "snow_in_hr": sample.snow_in_hr,
        },
        "conditions": {
            name: {
                "risk": cond.risk.name if cond.risk is not None else "UNASSESSED",
                "value": cond.value,
                "unit": cond.unit,
                "load_adjusted": cond.load_adjusted,
                "reason": cond.reason,
            }
            for name, cond in assessed.conditions.items()
        },
    }
    return payload, CheckpointPoint(cp_id, dist, assessed.risk)


def _format_duration(seconds: float) -> str:
    mins = round(seconds / 60.0)
    hrs, rem = divmod(mins, 60)
    return f"{hrs}h {rem:02d}m" if hrs else f"{rem}m"


def plan_trip(
    validated: dict[str, Any],
    *,
    routing_provider: RoutingProvider | None = None,
    weather_provider: WeatherProvider | None = None,
    mode: str | None = None,
) -> dict[str, Any]:
    """Execute end-to-end route generation, weather assessment, and recommendation."""
    _, default_router, default_weather, default_mode = get_providers()
    router = routing_provider or default_router
    weather = weather_provider or default_weather
    active_mode = mode or default_mode

    origin = validated["origin"]
    destination = validated["destination"]
    departure: datetime = validated["departure_at"]
    tz_name: str = validated["display_timezone"]
    load_lb = float(validated["load_weight_lb"])
    interval = int(validated["checkpoint_interval_miles"])

    dep_iso = departure.astimezone(UTC).isoformat().replace("+00:00", "Z")
    # One overall time budget for routing plus weather keeps the request inside
    # worker/serverless time limits; weather calls past it degrade to UNASSESSED.
    with provider_deadline(getattr(settings, "PROVIDER_BUDGET_SECONDS", None)):
        raw_routes = router.routes(origin, destination, departure_at_iso=dep_iso)[:3]
        if not raw_routes:
            raise ProviderError(
                "Routing provider returned no usable routes.",
                provider=router.name,
                code="NO_ROUTES",
            )

        prepared = [_prepare_route(r, departure, interval) for r in raw_routes]

        # Fetch weather per route concurrently (one batched call per route). Each task
        # runs in a copy of this context so it shares the provider deadline.
        with ThreadPoolExecutor(max_workers=min(3, len(prepared))) as pool:
            futures = [
                pool.submit(
                    contextvars.copy_context().run,
                    weather.forecasts,
                    [(pt[1][1], pt[1][0]) for pt in item["sampled"]],
                )
                for item in prepared
            ]
            route_forecasts = [f.result() for f in futures]

    routes_out: list[dict[str, Any]] = []
    metrics_list: list[RouteMetrics] = []
    for idx, (item, forecasts) in enumerate(zip(prepared, route_forecasts, strict=False), start=1):
        route: RouteOption = item["route"]
        label = f"Route {idx}"
        cp_payloads: list[dict[str, Any]] = []
        cp_points: list[CheckpointPoint] = []
        for seq, ((dist, coord), eta, fc) in enumerate(
            zip(item["sampled"], item["etas"], forecasts, strict=False), start=1
        ):
            cp_json, cp_pt = _serialize_checkpoint(
                route.route_id, seq, dist, coord, eta, tz_name, item["eta_method"], fc, load_lb
            )
            cp_payloads.append(cp_json)
            cp_points.append(cp_pt)

        metrics = summarize_route(route.route_id, label, cp_points, route.duration_seconds)
        metrics_list.append(metrics)
        routes_out.append(
            {
                "route_id": route.route_id,
                "label": label,
                "distance_miles": round(metrics.distance_miles, 1),
                "duration_seconds": round(metrics.duration_seconds),
                "duration_display": _format_duration(metrics.duration_seconds),
                "eta_method": item["eta_method"],
                "destination_eta_local": cp_payloads[-1]["eta_local"],
                "complete": metrics.complete,
                "eligible": metrics.eligible,
                "ineligible_reason": metrics.ineligible_reason,
                "avg_risk": round(metrics.avg_risk, 2) if metrics.avg_risk is not None else None,
                "risk_miles": {k: round(v, 1) for k, v in metrics.miles_by_level().items()},
                "geometry": [[lon, lat] for lon, lat in route.geometry],
                "checkpoints": cp_payloads,
            }
        )

    rec = recommend_routes(metrics_list)
    warnings: list[str] = []
    if active_mode == "demo":
        warnings.append("Demo mode active: routes and weather are simulated.")
    if not router.truck_restrictions_supported:
        warnings.append(
            "Routes use standard driving geometry and are not verified for truck restrictions."
        )
    if len(routes_out) < 3:
        warnings.append(f"Routing provider returned {len(routes_out)} route option(s).")
    if rec.all_disqualified:
        warnings.append("No safe route at this departure time.")

    assessment_id = secrets.token_urlsafe(16)
    save_heatmap_context(
        assessment_id,
        geometries=[r["geometry"] for r in routes_out],
        distances=[r["distance_miles"] for r in routes_out],
        load_weight_lb=load_lb,
        departure_utc=departure.astimezone(UTC),
        display_timezone=tz_name,
        mode=active_mode,
    )
    cache.set(f"trip:mode:{assessment_id}", active_mode, timeout=7200)

    return {
        "assessment_id": assessment_id,
        "mode": active_mode,
        "departure_utc": dep_iso,
        "display_timezone": tz_name,
        "load_weight_lb": load_lb,
        "checkpoint_interval_miles": interval,
        "warnings": warnings,
        "recommendation": {
            "recommended_route_id": rec.recommended_route_id,
            "least_bad_route_id": rec.least_bad_route_id,
            "all_disqualified": rec.all_disqualified,
            "eligible_route_ids": list(rec.eligible_route_ids),
            "rationale": rec.rationale,
        },
        "routes": routes_out,
    }
