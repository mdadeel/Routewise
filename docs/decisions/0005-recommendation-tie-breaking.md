# ADR 0005: Recommendation Tie-Breaking & Disqualification

- **Context**: Floating-point distance sums can differ by `0.01` miles and flip a tie-break unpredictably.
- **Decision**: Disqualify routes with any `NO_TRAVEL` or `UNASSESSED` checkpoint, sort eligible routes by `(round(severe_miles), round(high_miles), round(avg_risk, 2), round(duration_seconds), route_id)`, and surface the route with fewest `no_travel_miles` as `least_bad` when all disqualify.
- **Consequence**: Deterministic, noise-resistant recommendations with concrete numeric rationales.
