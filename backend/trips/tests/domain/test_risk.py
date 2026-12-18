"""Exhaustive boundary tests for weather and load-weight risk rules."""
from __future__ import annotations

import pytest

from trips.domain import (
    DomainValidationError,
    RiskLevel,
    WeatherSample,
    assess_checkpoint,
    classify_condition,
    classify_wind,
)


@pytest.mark.parametrize(
    ("wind", "expected"),
    [
        (0.0, RiskLevel.LOW),
        (24.99, RiskLevel.LOW),
        (25.0, RiskLevel.MODERATE),
        (34.99, RiskLevel.MODERATE),
        (35.0, RiskLevel.HIGH),
        (44.99, RiskLevel.HIGH),
        (45.0, RiskLevel.SEVERE),
        (54.99, RiskLevel.SEVERE),
        (55.0, RiskLevel.NO_TRAVEL),
        (80.0, RiskLevel.NO_TRAVEL),
    ],
)
def test_wind_boundaries(wind: float, expected: RiskLevel) -> None:
    assert classify_condition("wind", wind) == expected


@pytest.mark.parametrize(
    ("rain", "expected"),
    [
        (0.0, RiskLevel.LOW),
        (0.099, RiskLevel.LOW),
        (0.10, RiskLevel.MODERATE),
        (0.249, RiskLevel.MODERATE),
        (0.25, RiskLevel.HIGH),
        (0.499, RiskLevel.HIGH),
        (0.50, RiskLevel.SEVERE),
        (1.00, RiskLevel.SEVERE),
        (1.001, RiskLevel.NO_TRAVEL),
    ],
)
def test_rain_boundaries(rain: float, expected: RiskLevel) -> None:
    assert classify_condition("rain", rain) == expected


@pytest.mark.parametrize(
    ("snow", "expected"),
    [
        (0.0, RiskLevel.LOW),
        (0.499, RiskLevel.LOW),
        (0.5, RiskLevel.MODERATE),
        (0.999, RiskLevel.MODERATE),
        (1.0, RiskLevel.HIGH),
        (1.999, RiskLevel.HIGH),
        (2.0, RiskLevel.SEVERE),
        (3.0, RiskLevel.SEVERE),
        (3.01, RiskLevel.NO_TRAVEL),
    ],
)
def test_snow_boundaries(snow: float, expected: RiskLevel) -> None:
    assert classify_condition("snow", snow) == expected


@pytest.mark.parametrize(
    ("wind", "load", "expected", "adjusted"),
    [
        (55.0, 0.0, RiskLevel.NO_TRAVEL, False),
        (45.0, 29_999.0, RiskLevel.SEVERE, False),
        (45.0, 30_000.0, RiskLevel.SEVERE, False),
        (45.0, 30_001.0, RiskLevel.NO_TRAVEL, True),
        (54.99, 30_001.0, RiskLevel.NO_TRAVEL, True),
        (35.0, 39_999.0, RiskLevel.HIGH, False),
        (35.0, 40_000.0, RiskLevel.HIGH, False),
        (35.0, 40_001.0, RiskLevel.SEVERE, True),
        (44.99, 40_001.0, RiskLevel.SEVERE, True),
        (34.99, 60_000.0, RiskLevel.MODERATE, False),
    ],
)
def test_load_rules_at_below_and_above_limits(
    wind: float, load: float, expected: RiskLevel, adjusted: bool
) -> None:
    result = classify_wind(wind, load)
    assert result.risk == expected
    assert result.load_adjusted is adjusted


def test_max_of_conditions_and_load_never_lowers_existing_level() -> None:
    assessed = assess_checkpoint(
        WeatherSample(wind_mph=38.0, rain_in_hr=1.05, snow_in_hr=0.0),
        load_weight_lb=45_000.0,
    )
    assert assessed.forecast_available is True
    assert assessed.risk == RiskLevel.NO_TRAVEL
    assert assessed.conditions["wind"].risk == RiskLevel.SEVERE


def test_missing_weather_is_never_treated_as_low() -> None:
    assessed = assess_checkpoint(
        WeatherSample(wind_mph=5.0, rain_in_hr=None, snow_in_hr=0.0),
        load_weight_lb=20_000.0,
    )
    assert assessed.forecast_available is False
    assert assessed.risk is None
    assert "rain" in assessed.reason


def test_negative_or_nan_values_rejected() -> None:
    with pytest.raises(DomainValidationError):
        classify_condition("wind", -1.0)
    with pytest.raises(DomainValidationError):
        classify_condition("rain", float("nan"))
