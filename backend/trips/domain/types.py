"""Pure domain types and exceptions for weather-aware truck routing."""
from __future__ import annotations

from dataclasses import dataclass
from enum import IntEnum


class RiskLevel(IntEnum):
    """Ordinal route/checkpoint weather risk levels (0=Low to 4=No Travel)."""

    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4

    @property
    def label(self) -> str:
        return self.name.replace("_", " ").title()


class DomainValidationError(ValueError):
    """Raised when domain inputs violate invariants."""


@dataclass(frozen=True)
class WeatherSample:
    """Normalized hourly weather values at a checkpoint or grid cell."""

    wind_mph: float | None
    rain_in_hr: float | None
    snow_in_hr: float | None
    wind_gusts_mph: float | None = None


@dataclass(frozen=True)
class ConditionAssessment:
    """Risk classification for a single weather condition."""

    condition: str
    risk: RiskLevel | None
    base_risk: RiskLevel | None
    value: float | None
    unit: str
    load_adjusted: bool
    reason: str


@dataclass(frozen=True)
class CheckpointAssessment:
    """Combined weather/load assessment for a checkpoint."""

    forecast_available: bool
    risk: RiskLevel | None
    reason: str
    conditions: dict[str, ConditionAssessment]


@dataclass(frozen=True)
class CheckpointPoint:
    """Minimal checkpoint input for route risk aggregation."""

    checkpoint_id: str
    distance_miles: float
    risk: RiskLevel | None


@dataclass(frozen=True)
class RouteMetrics:
    """Aggregated risk miles and eligibility metrics for a single route."""

    route_id: str
    label: str
    distance_miles: float
    duration_seconds: float
    complete: bool
    eligible: bool
    ineligible_reason: str | None
    low_miles: float
    moderate_miles: float
    high_miles: float
    severe_miles: float
    no_travel_miles: float
    unassessed_miles: float
    avg_risk: float | None

    def miles_by_level(self) -> dict[str, float]:
        return {
            "LOW": self.low_miles,
            "MODERATE": self.moderate_miles,
            "HIGH": self.high_miles,
            "SEVERE": self.severe_miles,
            "NO_TRAVEL": self.no_travel_miles,
            "UNASSESSED": self.unassessed_miles,
        }


@dataclass(frozen=True)
class RecommendationResult:
    """Deterministic route recommendation and dynamic comparison rationale."""

    recommended_route_id: str | None
    least_bad_route_id: str | None
    all_disqualified: bool
    eligible_route_ids: tuple[str, ...]
    rationale: str
