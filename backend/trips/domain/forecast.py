"""Pure helpers for matching a target time to an hourly forecast series."""
from __future__ import annotations

from bisect import bisect_left
from collections.abc import Sequence

MAX_FORECAST_GAP_SECONDS = 3600.0


def nearest_hour_index(
    times_epoch: Sequence[float],
    target_epoch: float,
    max_gap_seconds: float = MAX_FORECAST_GAP_SECONDS,
) -> int | None:
    """Index of the forecast time closest to ``target_epoch``, within ``max_gap_seconds``.

    ``times_epoch`` must be sorted ascending. On a tie the earlier time wins. Returns
    None when the series is empty or no time is close enough.
    """
    pos = bisect_left(times_epoch, target_epoch)
    best_idx: int | None = None
    best_diff = float("inf")
    for candidate in (pos - 1, pos):
        if 0 <= candidate < len(times_epoch):
            diff = abs(times_epoch[candidate] - target_epoch)
            if diff <= max_gap_seconds and diff < best_diff:
                best_diff = diff
                best_idx = candidate
    return best_idx
