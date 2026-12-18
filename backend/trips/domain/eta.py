"""Pure checkpoint ETA estimation from step timings or proportional distance."""
from __future__ import annotations

import math
from collections.abc import Sequence
from datetime import datetime, timedelta

from .types import DomainValidationError


def _validate_eta_inputs(
    departure: datetime,
    duration_seconds: float,
    checkpoint_distances_miles: Sequence[float],
    total_distance_miles: float,
) -> None:
    if departure.tzinfo is None or departure.utcoffset() is None:
        raise DomainValidationError("departure must be timezone-aware")
    if duration_seconds < 0 or total_distance_miles <= 0:
        raise DomainValidationError("duration must be non-negative and route distance positive")
    prev = -1.0
    for dist in checkpoint_distances_miles:
        if not math.isfinite(dist) or dist < 0 or dist > total_distance_miles or dist < prev:
            raise DomainValidationError("checkpoint distances must be ordered within route bounds")
        prev = dist


def estimate_etas_from_segments(
    departure: datetime,
    duration_seconds: float,
    checkpoint_distances_miles: Sequence[float],
    total_distance_miles: float,
    timing_segments: Sequence[tuple[float, float]],
) -> list[datetime]:
    """Interpolate checkpoint ETAs using provider segment distances and durations."""
    _validate_eta_inputs(
        departure, duration_seconds, checkpoint_distances_miles, total_distance_miles
    )
    valid = [
        (float(d), float(s))
        for d, s in timing_segments
        if math.isfinite(float(d)) and math.isfinite(float(s)) and float(d) > 0 and float(s) > 0
    ]
    sum_dist = sum(d for d, _ in valid)
    sum_dur = sum(s for _, s in valid)
    if not valid or sum_dist <= 0 or sum_dur <= 0:
        raise DomainValidationError(
            "provider timing segments must have positive distance and duration"
        )

    profile: list[tuple[float, float]] = [(0.0, 0.0)]
    acc_d = acc_s = 0.0
    for d, s in valid:
        acc_d += d
        acc_s += s
        profile.append(
            (total_distance_miles * acc_d / sum_dist, duration_seconds * acc_s / sum_dur)
        )
    profile[-1] = (total_distance_miles, duration_seconds)

    etas: list[datetime] = []
    for dist in checkpoint_distances_miles:
        for idx in range(1, len(profile)):
            end_d, end_s = profile[idx]
            if dist <= end_d or idx == len(profile) - 1:
                start_d, start_s = profile[idx - 1]
                width = end_d - start_d
                frac = 0.0 if width <= 0 else (dist - start_d) / width
                elapsed = start_s + (end_s - start_s) * min(1.0, max(0.0, frac))
                etas.append(departure + timedelta(seconds=elapsed))
                break
    return etas


def estimate_checkpoint_etas(
    departure: datetime,
    duration_seconds: float,
    checkpoint_distances_miles: Sequence[float],
    total_distance_miles: float,
) -> list[datetime]:
    """Fallback ETA calculation proportional to distance along the route."""
    _validate_eta_inputs(
        departure, duration_seconds, checkpoint_distances_miles, total_distance_miles
    )
    return [
        departure + timedelta(seconds=duration_seconds * (dist / total_distance_miles))
        for dist in checkpoint_distances_miles
    ]
