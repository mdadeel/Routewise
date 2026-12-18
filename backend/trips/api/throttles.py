"""DRF per-endpoint rate throttles."""
from __future__ import annotations

from rest_framework.throttling import AnonRateThrottle


class PlanThrottle(AnonRateThrottle):
    scope = "plan"


class HeatmapThrottle(AnonRateThrottle):
    scope = "heatmap"


class GeocodeThrottle(AnonRateThrottle):
    scope = "geocode"
