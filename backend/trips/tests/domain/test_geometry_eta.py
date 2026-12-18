"""Tests for polyline sampling and checkpoint ETA calculation."""
from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from trips.domain import (
    DomainValidationError,
    estimate_checkpoint_etas,
    estimate_etas_from_segments,
    haversine_miles,
    sample_polyline,
)


def test_sampling_10_25_50_always_includes_origin_and_destination() -> None:
    coords = [(-87.6298, 41.8781), (-89.0, 40.0), (-90.1994, 38.6270)]
    total = haversine_miles(coords[0], coords[1]) + haversine_miles(coords[1], coords[2])

    for interval in (10, 25, 50):
        pts = sample_polyline(coords, interval)
        assert pts[0][0] == 0.0
        assert pts[0][1] == coords[0]
        assert pts[-1][0] == pytest.approx(total)
        assert pts[-1][1] == coords[-1]
        for prev, curr in zip(pts[:-1], pts[1:-1], strict=False):
            assert curr[0] - prev[0] == pytest.approx(float(interval))


def test_eta_requires_timezone_aware_departure() -> None:
    naive = datetime(2026, 12, 20, 8, 0)
    with pytest.raises(DomainValidationError):
        estimate_checkpoint_etas(naive, 3600, [0.0, 50.0], 50.0)


def test_segment_etas_reflect_non_uniform_speeds() -> None:
    dep = datetime(2026, 12, 20, 8, 0, tzinfo=UTC)
    # First 50 mi takes 1h, second 50 mi takes 3h -> total 4h
    etas = estimate_etas_from_segments(
        dep,
        4 * 3600,
        [0.0, 50.0, 100.0],
        100.0,
        [(50.0, 3600.0), (50.0, 10800.0)],
    )
    assert etas[0] == dep
    assert etas[1] == dep + timedelta(hours=1)
    assert etas[2] == dep + timedelta(hours=4)
