"""nearest_hour_index: closest forecast hour within the allowed gap."""
from __future__ import annotations

import pytest

from trips.domain import nearest_hour_index

HOURS = [0.0, 3600.0, 7200.0]


@pytest.mark.parametrize(
    ("target", "expected"),
    [
        (0.0, 0),
        (3600.0, 1),
        (1000.0, 0),
        (2600.0, 1),
        (1800.0, 0),  # exact tie: earlier hour wins
        (-3600.0, 0),  # exactly one hour before the series still matches
        (7200.0 + 3600.0, 2),  # exactly one hour after the series still matches
        (-3600.5, None),  # too early
        (7200.0 + 3600.5, None),  # too late
    ],
)
def test_nearest_hour_index(target: float, expected: int | None) -> None:
    assert nearest_hour_index(HOURS, target) == expected


def test_empty_series() -> None:
    assert nearest_hour_index([], 0.0) is None


def test_custom_gap() -> None:
    assert nearest_hour_index(HOURS, 4000.0, max_gap_seconds=60.0) is None
    assert nearest_hour_index(HOURS, 3630.0, max_gap_seconds=60.0) == 1
