"""Pure weather and load-weight risk classification rules."""
from __future__ import annotations

import math

from .types import (
    CheckpointAssessment,
    ConditionAssessment,
    DomainValidationError,
    RiskLevel,
    WeatherSample,
)

# Lower-inclusive, upper-exclusive bands: [prev_bound, upper_bound) -> level.
_BANDS: dict[str, tuple[tuple[float, RiskLevel], ...]] = {
    "wind": (
        (25.0, RiskLevel.LOW),
        (35.0, RiskLevel.MODERATE),
        (45.0, RiskLevel.HIGH),
        (55.0, RiskLevel.SEVERE),
    ),
    "rain": (
        (0.10, RiskLevel.LOW),
        (0.25, RiskLevel.MODERATE),
        (0.50, RiskLevel.HIGH),
    ),
    "snow": (
        (0.5, RiskLevel.LOW),
        (1.0, RiskLevel.MODERATE),
        (2.0, RiskLevel.HIGH),
    ),
}

# Literal No Travel cutoffs from the brief: wind >= 55, rain > 1.00, snow > 3.0.
_SEVERE_UPPER: dict[str, tuple[float, bool]] = {
    "wind": (55.0, False),  # >= 55 is NO_TRAVEL
    "rain": (1.00, True),   # <= 1.00 is SEVERE, > 1.00 is NO_TRAVEL
    "snow": (3.0, True),    # <= 3.0 is SEVERE, > 3.0 is NO_TRAVEL
}

_UNITS: dict[str, str] = {"wind": "mph", "rain": "in/hr", "snow": "in/hr"}

WIND_NO_TRAVEL_MPH = 55.0
WIND_HEAVY_LOAD_NO_TRAVEL_MPH = 45.0
WIND_HEAVY_LOAD_SEVERE_MPH = 35.0
LOAD_NO_TRAVEL_LB = 30_000.0
LOAD_SEVERE_LB = 40_000.0


def validate_non_negative(value: float, field: str) -> float:
    """Validate that a numeric measurement is finite and non-negative."""
    try:
        number = float(value)
    except (TypeError, ValueError) as exc:
        raise DomainValidationError(f"{field} must be a finite non-negative number") from exc
    if not math.isfinite(number) or number < 0:
        raise DomainValidationError(f"{field} must be a finite non-negative number")
    return number


def classify_condition(condition: str, value: float) -> RiskLevel:
    """Classify a single weather value using threshold tables.

    >>> classify_condition("rain", 0.25)
    <RiskLevel.HIGH: 2>
    >>> classify_condition("rain", 1.00)
    <RiskLevel.SEVERE: 3>
    """
    if condition not in _BANDS:
        raise DomainValidationError(f"unsupported weather condition: {condition}")
    number = validate_non_negative(value, condition)
    for upper, level in _BANDS[condition]:
        if number < upper:
            return level
    severe_limit, inclusive = _SEVERE_UPPER[condition]
    if (number <= severe_limit) if inclusive else (number < severe_limit):
        return RiskLevel.SEVERE
    return RiskLevel.NO_TRAVEL


def classify_wind(wind_mph: float, load_weight_lb: float) -> ConditionAssessment:
    """Apply base wind thresholds and strict load-weight modifiers.

    >>> classify_wind(46.0, 30_000.0).risk
    <RiskLevel.SEVERE: 3>
    >>> classify_wind(46.0, 30_001.0).risk
    <RiskLevel.NO_TRAVEL: 4>
    """
    wind = validate_non_negative(wind_mph, "wind_mph")
    load = validate_non_negative(load_weight_lb, "load_weight_lb")
    base = classify_condition("wind", wind)
    risk = base
    adjusted = False
    if wind >= WIND_NO_TRAVEL_MPH:
        risk = RiskLevel.NO_TRAVEL
        reason = f"wind {wind:g} mph (>= {WIND_NO_TRAVEL_MPH:g} mph No Travel)"
    elif wind >= WIND_HEAVY_LOAD_NO_TRAVEL_MPH and load > LOAD_NO_TRAVEL_LB:
        risk = RiskLevel.NO_TRAVEL
        adjusted = True
        reason = f"wind {wind:g} mph with {load:,.0f} lb load (> 30,000 lb)"
    elif wind >= WIND_HEAVY_LOAD_SEVERE_MPH and load > LOAD_SEVERE_LB:
        risk = max(risk, RiskLevel.SEVERE)
        adjusted = True
        reason = f"wind {wind:g} mph with {load:,.0f} lb load (> 40,000 lb)"
    else:
        reason = f"wind {wind:g} mph ({base.label})"
    return ConditionAssessment("wind", risk, base, wind, "mph", adjusted, reason)


def classify_risk_level(sample: WeatherSample, load_weight_lb: float) -> RiskLevel | None:
    """Fast-path risk level classification with no reason-string or object allocations."""
    load = validate_non_negative(load_weight_lb, "load_weight_lb")
    if sample.wind_mph is None or sample.rain_in_hr is None or sample.snow_in_hr is None:
        return None
    wind = validate_non_negative(sample.wind_mph, "wind_mph")
    wind_risk = classify_condition("wind", wind)
    if wind >= WIND_HEAVY_LOAD_NO_TRAVEL_MPH and load > LOAD_NO_TRAVEL_LB:
        wind_risk = RiskLevel.NO_TRAVEL
    elif wind >= WIND_HEAVY_LOAD_SEVERE_MPH and load > LOAD_SEVERE_LB:
        if wind_risk < RiskLevel.SEVERE:
            wind_risk = RiskLevel.SEVERE
    rain_risk = classify_condition("rain", sample.rain_in_hr)
    snow_risk = classify_condition("snow", sample.snow_in_hr)
    return max(wind_risk, rain_risk, snow_risk)


def assess_checkpoint(
    sample: WeatherSample,
    load_weight_lb: float,
    missing_reasons: dict[str, str] | None = None,
) -> CheckpointAssessment:
    """Assess a checkpoint; missing any required field marks forecast_available=False."""
    validate_non_negative(load_weight_lb, "load_weight_lb")
    reasons = missing_reasons or {}
    raw_values = {
        "wind": sample.wind_mph,
        "rain": sample.rain_in_hr,
        "snow": sample.snow_in_hr,
    }
    conditions: dict[str, ConditionAssessment] = {}
    missing: list[str] = []
    for name, raw in raw_values.items():
        if raw is None:
            msg = reasons.get(name, f"{name} forecast unavailable")
            missing.append(msg)
            conditions[name] = ConditionAssessment(
                name, None, None, None, _UNITS[name], False, msg
            )
            continue
        if name == "wind":
            conditions[name] = classify_wind(raw, load_weight_lb)
        else:
            val = validate_non_negative(raw, name)
            lvl = classify_condition(name, val)
            conditions[name] = ConditionAssessment(
                name,
                lvl,
                lvl,
                val,
                _UNITS[name],
                False,
                f"{name} {val:g} {_UNITS[name]} ({lvl.label})",
            )
    if missing:
        return CheckpointAssessment(False, None, "; ".join(missing), conditions)
    overall = max(
        (c.risk for c in conditions.values() if c.risk is not None),
        default=RiskLevel.LOW,
    )
    drivers = [c.reason for c in conditions.values() if c.risk == overall]
    return CheckpointAssessment(True, overall, "; ".join(drivers), conditions)
