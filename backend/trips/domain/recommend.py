"""Pure route risk aggregation and deterministic recommendation."""
from __future__ import annotations

from collections.abc import Iterable

from .types import (
    CheckpointPoint,
    DomainValidationError,
    RecommendationResult,
    RiskLevel,
    RouteMetrics,
)


def summarize_route(
    route_id: str,
    label: str,
    checkpoints: Iterable[CheckpointPoint],
    duration_seconds: float,
    *,
    tolerance: float = 1e-6,
) -> RouteMetrics:
    """Aggregate miles per risk level; each checkpoint owns the segment ending at itself."""
    points = list(checkpoints)
    if len(points) < 2:
        raise DomainValidationError("at least origin and destination checkpoints are required")
    if abs(points[0].distance_miles) > tolerance:
        raise DomainValidationError("first checkpoint must be at route distance zero")
    if duration_seconds < 0:
        raise DomainValidationError("duration_seconds must be non-negative")

    prev = -tolerance
    for pt in points:
        if pt.distance_miles < 0 or pt.distance_miles <= prev:
            raise DomainValidationError("checkpoint distances must be strictly increasing")
        prev = pt.distance_miles

    buckets: dict[str, float] = {lvl.name: 0.0 for lvl in RiskLevel}
    unassessed = 0.0
    weighted = 0.0
    assessed_dist = 0.0

    for left, right in zip(points, points[1:], strict=False):
        seg_miles = right.distance_miles - left.distance_miles
        if right.risk is None:
            unassessed += seg_miles
        else:
            buckets[right.risk.name] += seg_miles
            weighted += seg_miles * int(right.risk)
            assessed_dist += seg_miles

    has_no_travel = any(pt.risk == RiskLevel.NO_TRAVEL for pt in points) or (
        buckets[RiskLevel.NO_TRAVEL.name] > tolerance
    )
    has_unassessed = any(pt.risk is None for pt in points) or (unassessed > tolerance)
    complete = not has_unassessed
    eligible = complete and not has_no_travel
    reason = None if eligible else ("NO_TRAVEL_MILES" if has_no_travel else "INCOMPLETE_ASSESSMENT")
    avg_risk = (weighted / assessed_dist) if assessed_dist > 0 else None

    return RouteMetrics(
        route_id=route_id,
        label=label,
        distance_miles=points[-1].distance_miles,
        duration_seconds=float(duration_seconds),
        complete=complete,
        eligible=eligible,
        ineligible_reason=reason,
        low_miles=buckets[RiskLevel.LOW.name],
        moderate_miles=buckets[RiskLevel.MODERATE.name],
        high_miles=buckets[RiskLevel.HIGH.name],
        severe_miles=buckets[RiskLevel.SEVERE.name],
        no_travel_miles=buckets[RiskLevel.NO_TRAVEL.name],
        unassessed_miles=unassessed,
        avg_risk=avg_risk,
    )


def _rank_key(route: RouteMetrics) -> tuple[int, int, float, int, str]:
    avg = round(route.avg_risk, 2) if route.avg_risk is not None else float("inf")
    return (
        round(route.severe_miles),
        round(route.high_miles),
        avg,
        round(route.duration_seconds),
        route.route_id,
    )


def _least_bad_key(route: RouteMetrics) -> tuple[int, int, int, int, float, int, str]:
    avg = round(route.avg_risk, 2) if route.avg_risk is not None else float("inf")
    return (
        round(route.no_travel_miles),
        round(route.unassessed_miles),
        round(route.severe_miles),
        round(route.high_miles),
        avg,
        round(route.duration_seconds),
        route.route_id,
    )


def _duration_note(winner: RouteMetrics, others: list[RouteMetrics]) -> str:
    if not others:
        return ""
    fastest = min(others, key=lambda r: r.duration_seconds)
    diff_min = round((winner.duration_seconds - fastest.duration_seconds) / 60.0)
    if diff_min > 0:
        return f"; {diff_min} min slower than the fastest option"
    return ""


def _build_rationale(winner: RouteMetrics, others: list[RouteMetrics]) -> str:
    if not others:
        return (
            f"Only eligible route with zero No Travel miles "
            f"({round(winner.severe_miles)} severe mi)."
        )
    w_sev, w_high = round(winner.severe_miles), round(winner.high_miles)
    w_avg = round(winner.avg_risk or 0.0, 2)
    other_sev = [round(r.severe_miles) for r in others]
    if any(w_sev < s for s in other_sev):
        vs = " and ".join(str(s) for s in other_sev)
        return f"Fewest severe miles ({w_sev} vs {vs}){_duration_note(winner, others)}."
    other_high = [round(r.high_miles) for r in others]
    if any(w_high < h for h in other_high):
        vs = " and ".join(str(h) for h in other_high)
        return f"Fewest high-risk miles ({w_high} vs {vs}){_duration_note(winner, others)}."
    other_avg = [round(r.avg_risk or 0.0, 2) for r in others]
    if any(w_avg < a for a in other_avg):
        vs = " and ".join(f"{a:.2f}" for a in other_avg)
        return f"Lowest average risk ({w_avg:.2f} vs {vs}){_duration_note(winner, others)}."
    w_min = round(winner.duration_seconds / 60.0)
    other_mins = [round(r.duration_seconds / 60.0) for r in others]
    if any(m == w_min for m in other_mins):
        fastest_other = min(r.duration_seconds for r in others)
        diff_s = round(fastest_other - winner.duration_seconds)
        if diff_s > 0:
            return f"Faster by {diff_s}s after tied weather risk."
        return "Tied on weather risk and travel time."
    other_min = " and ".join(f"{m} min" for m in other_mins)
    return f"Shortest travel time ({w_min} min vs {other_min}) after tied weather risk."


def recommend_routes(routes: Iterable[RouteMetrics]) -> RecommendationResult:
    """Select the safest eligible route or identify the least-bad option if all disqualify."""
    all_routes = list(routes)
    if not all_routes:
        return RecommendationResult(None, None, True, (), "No routes available to evaluate.")

    eligible = [r for r in all_routes if r.eligible]
    if not eligible:
        least_bad = min(all_routes, key=_least_bad_key)
        return RecommendationResult(
            recommended_route_id=None,
            least_bad_route_id=least_bad.route_id,
            all_disqualified=True,
            eligible_route_ids=(),
            rationale=(
                f"No safe route at this departure time; {least_bad.label} is least exposed "
                f"({round(least_bad.no_travel_miles)} No Travel mi)."
            ),
        )

    winner = min(eligible, key=_rank_key)
    others = [r for r in eligible if r.route_id != winner.route_id]
    return RecommendationResult(
        recommended_route_id=winner.route_id,
        least_bad_route_id=None,
        all_disqualified=False,
        eligible_route_ids=tuple(r.route_id for r in eligible),
        rationale=_build_rationale(winner, others),
    )
