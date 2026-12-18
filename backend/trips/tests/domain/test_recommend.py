"""Tests for segment ownership, recommendation ordering, tie-breaks, and disqualification."""
from __future__ import annotations

import pytest

from trips.domain import (
    CheckpointPoint,
    RiskLevel,
    recommend_routes,
    summarize_route,
)


def test_segment_ownership_uses_ending_checkpoint_and_partial_final() -> None:
    points = [
        CheckpointPoint("cp1", 0.0, RiskLevel.NO_TRAVEL),  # origin owns 0 miles
        CheckpointPoint("cp2", 25.0, RiskLevel.LOW),       # owns 0..25 (25 mi LOW)
        CheckpointPoint("cp3", 50.0, RiskLevel.HIGH),      # owns 25..50 (25 mi HIGH)
        CheckpointPoint("cp4", 62.0, RiskLevel.MODERATE),  # owns 50..62 (12 mi MODERATE)
    ]
    summary = summarize_route("r1", "Route 1", points, 3600.0)
    assert summary.low_miles == pytest.approx(25.0)
    assert summary.high_miles == pytest.approx(25.0)
    assert summary.moderate_miles == pytest.approx(12.0)
    # Origin NO_TRAVEL checkpoint still disqualifies the route even with 0 owned miles.
    assert summary.eligible is False
    assert summary.ineligible_reason == "NO_TRAVEL_MILES"


def test_missing_checkpoint_excluded_from_average_and_disqualifies() -> None:
    points = [
        CheckpointPoint("cp1", 0.0, RiskLevel.LOW),
        CheckpointPoint("cp2", 25.0, RiskLevel.HIGH),
        CheckpointPoint("cp3", 50.0, None),
    ]
    summary = summarize_route("r1", "Route 1", points, 3600.0)
    assert summary.complete is False
    assert summary.eligible is False
    assert summary.unassessed_miles == pytest.approx(25.0)
    assert summary.avg_risk == pytest.approx(float(RiskLevel.HIGH))


def test_recommendation_priority_and_float_noise_stability() -> None:
    # r1 and r2 tie after rounding severe_miles (0 vs 0), high_miles (10 vs 10),
    # and avg_risk (1.23), so shorter duration wins.
    r1 = summarize_route(
        "r1",
        "Route 1",
        [
            CheckpointPoint("a", 0.0, RiskLevel.LOW),
            CheckpointPoint("b", 10.2, RiskLevel.HIGH),
            CheckpointPoint("c", 50.0, RiskLevel.MODERATE),
        ],
        4200.0,
    )
    r2 = summarize_route(
        "r2",
        "Route 2",
        [
            CheckpointPoint("a", 0.0, RiskLevel.LOW),
            CheckpointPoint("b", 9.8, RiskLevel.HIGH),
            CheckpointPoint("c", 50.0, RiskLevel.MODERATE),
        ],
        3600.0,
    )
    result = recommend_routes([r1, r2])
    assert result.recommended_route_id == "r2"
    assert result.all_disqualified is False
    assert "min" in result.rationale


def test_missing_origin_forecast_disqualifies_route() -> None:
    points = [
        CheckpointPoint("cp1", 0.0, None),
        CheckpointPoint("cp2", 25.0, RiskLevel.LOW),
    ]
    summary = summarize_route("r1", "Route 1", points, 1800.0)
    assert summary.complete is False
    assert summary.eligible is False
    assert summary.ineligible_reason == "INCOMPLETE_ASSESSMENT"


def test_all_disqualified_returns_least_bad_route() -> None:
    r1 = summarize_route(
        "r1",
        "Route 1",
        [CheckpointPoint("a", 0.0, RiskLevel.LOW), CheckpointPoint("b", 40.0, RiskLevel.NO_TRAVEL)],
        3000.0,
    )
    r2 = summarize_route(
        "r2",
        "Route 2",
        [
            CheckpointPoint("a", 0.0, RiskLevel.LOW),
            CheckpointPoint("b", 25.0, RiskLevel.LOW),
            CheckpointPoint("c", 40.0, RiskLevel.NO_TRAVEL),
        ],
        3600.0,
    )
    result = recommend_routes([r1, r2])
    assert result.recommended_route_id is None
    assert result.all_disqualified is True
    assert result.least_bad_route_id == "r2"
    assert "No safe route" in result.rationale
