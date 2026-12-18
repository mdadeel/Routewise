import { RISK_META, ROUTE_COLORS } from '../../lib/format'
import type { RecommendationData, RouteData } from '../../types/api'

interface RouteComparisonProps {
  routes: RouteData[]
  recommendation: RecommendationData
  selectedRouteId: string
  onSelectRoute: (routeId: string) => void
}

export function RouteComparison({
  routes,
  recommendation,
  selectedRouteId,
  onSelectRoute,
}: RouteComparisonProps) {
  return (
    <section className="comparison-panel">
      <div
        className={`recommendation-banner ${
          recommendation.all_disqualified ? 'is-disqualified' : ''
        }`}
      >
        <div className="rec-badge">
          {recommendation.all_disqualified ? 'NO SAFE ROUTE' : 'RECOMMENDED'}
        </div>
        <p className="rec-rationale">{recommendation.rationale}</p>
      </div>

      <div className="table-scroll">
        <table className="route-table">
          <thead>
            <tr>
              <th>Route</th>
              <th>Distance</th>
              <th>Duration</th>
              <th>Severe mi</th>
              <th>High mi</th>
              <th>No Travel mi</th>
              <th>Avg Risk</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {routes.map((route, idx) => {
              const isSelected = route.route_id === selectedRouteId
              const isRec = route.route_id === recommendation.recommended_route_id
              const isLeastBad = route.route_id === recommendation.least_bad_route_id
              const color = ROUTE_COLORS[idx % ROUTE_COLORS.length]
              return (
                <tr
                  key={route.route_id}
                  className={isSelected ? 'selected-row' : ''}
                  onClick={() => onSelectRoute(route.route_id)}
                >
                  <td>
                    <span className="route-swatch" style={{ backgroundColor: color }} />
                    <strong>{route.label}</strong>
                    {isRec && <span className="tag-rec">Recommended</span>}
                    {isLeastBad && <span className="tag-warn">Least Exposed</span>}
                  </td>
                  <td>{route.distance_miles.toFixed(1)} mi</td>
                  <td>{route.duration_display}</td>
                  <td>{route.risk_miles.SEVERE.toFixed(1)}</td>
                  <td>{route.risk_miles.HIGH.toFixed(1)}</td>
                  <td className={route.risk_miles.NO_TRAVEL > 0 ? 'text-danger' : ''}>
                    {route.risk_miles.NO_TRAVEL.toFixed(1)}
                  </td>
                  <td>{route.avg_risk !== null ? route.avg_risk.toFixed(2) : '—'}</td>
                  <td>
                    {route.complete ? (
                      <span
                        className="status-pill"
                        style={{
                          backgroundColor: RISK_META.LOW.soft,
                          color: RISK_META.LOW.color,
                        }}
                      >
                        Complete
                      </span>
                    ) : (
                      <span
                        className="status-pill"
                        style={{
                          backgroundColor: RISK_META.UNASSESSED.soft,
                          color: RISK_META.UNASSESSED.color,
                        }}
                      >
                        Incomplete
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
