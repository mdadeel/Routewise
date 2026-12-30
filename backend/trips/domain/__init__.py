"""Pure weather-aware truck routing domain package."""

from .eta import estimate_checkpoint_etas, estimate_etas_from_segments
from .forecast import nearest_hour_index
from .geometry import ALLOWED_INTERVALS, haversine_miles, sample_polyline
from .recommend import recommend_routes, summarize_route
from .risk import assess_checkpoint, classify_condition, classify_risk_level, classify_wind
from .types import (
    CheckpointAssessment,
    CheckpointPoint,
    ConditionAssessment,
    DomainValidationError,
    RecommendationResult,
    RiskLevel,
    RouteMetrics,
    WeatherSample,
)

__all__ = [
    "ALLOWED_INTERVALS",
    "CheckpointAssessment",
    "CheckpointPoint",
    "ConditionAssessment",
    "DomainValidationError",
    "RecommendationResult",
    "RiskLevel",
    "RouteMetrics",
    "WeatherSample",
    "assess_checkpoint",
    "classify_condition",
    "classify_risk_level",
    "classify_wind",
    "estimate_checkpoint_etas",
    "estimate_etas_from_segments",
    "haversine_miles",
    "nearest_hour_index",
    "recommend_routes",
    "sample_polyline",
    "summarize_route",
]
